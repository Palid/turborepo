# Reproducer for vercel/turborepo#12786

Synthetic, framework-free reproducer for [vercel/turborepo#12786](https://github.com/vercel/turborepo/issues/12786) — task signaled complete before subprocess writes declared outputs when descendants leave the tracked process group.

No Prisma, no real toolchain — just Node + Bun + Turbo. Reproduces deterministically on `turbo@2.9.12`.

## Run

```
bun install
bunx turbo build --filter=consumer
```

The `consumer` task fails with `error: Could not resolve: "../../producer/src/generated/client.js"` and Turbo prints `WARNING  no output files found for task producer#generate`.

## Modes

Edit `producer/package.json` and change the `--mode=` flag on the `generate` script. Race rates from 200 iterations on `oven/bun:1.3.10` (linux/arm64):

| mode | grandchild spawn | parent waits? | race rate |
| :--- | :--- | :---: | :---: |
| `same-group` | `spawn(node, [child], { stdio: "pipe" })` | yes | 0/200 (0%) |
| `setsid` | `spawn("setsid", ["node", child], { stdio: "pipe" })` | yes | 0/200 (0%) |
| `detached` | `spawn(node, [child], { stdio: "ignore", detached: true })` | no | 199/200 (99.5%) |
| `double-fork` | intermediate spawns detached worker, intermediate exits | no | 200/200 (100%) |
| `delayed-pgid` | grandchild spawns `setsid`'d writer after 50ms, exits | no | 200/200 (100%) |

`same-group` and `setsid` are controls — the wait-chain stays intact. The other three modes have a moment where the file-writing descendant leaves the tracked process group, and Turbo signals the task complete before the file is on disk.

## Stress loop

To run 200 iterations against a single mode, loop with a unique `.env.bisect` per iter (forces cache miss because it's an input). Each iter should also `rm -rf producer/src/generated consumer/dist` before invoking `turbo build --filter=consumer`.
