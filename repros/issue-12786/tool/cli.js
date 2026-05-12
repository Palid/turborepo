#!/usr/bin/env node
const { spawn } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')

const mode = (process.argv.find((a) => a.startsWith('--mode=')) || '').split(
  '=',
)[1]
if (!mode) {
  console.error(
    'usage: tool generate --mode=<same-group|detached|setsid|double-fork|delayed-pgid>',
  )
  process.exit(2)
}

// Mimic an early-print pattern (e.g. "Loaded config from foo.")
console.log('Loaded config.')

const grandchildPath = path.resolve(__dirname, 'grandchild.js')
const outFile = path.resolve(process.cwd(), 'src/generated/client.js')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

const wait = (c) =>
  new Promise((resolve, reject) => {
    c.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`exit ${code}`)),
    )
    c.on('error', reject)
  })

;(async () => {
  switch (mode) {
    case 'same-group':
      await wait(spawn('node', [grandchildPath, outFile], { stdio: 'pipe' }))
      break
    case 'detached':
      spawn('node', [grandchildPath, outFile], {
        stdio: 'ignore',
        detached: true,
      }).unref()
      return // parent exits immediately
    case 'setsid':
      await wait(
        spawn('setsid', ['node', grandchildPath, outFile], { stdio: 'pipe' }),
      )
      break
    case 'double-fork': {
      const intermediate = spawn(
        'node',
        [
          '-e',
          `require("child_process").spawn("node",[${JSON.stringify(grandchildPath)},${JSON.stringify(outFile)}],{stdio:"ignore",detached:true}).unref();process.exit(0);`,
        ],
        { stdio: 'pipe' },
      )
      await wait(intermediate)
      return // parent exits; writer is orphaned
    }
    case 'delayed-pgid':
      await wait(
        spawn('node', [grandchildPath, outFile], {
          stdio: 'pipe',
          env: { ...process.env, DELAYED_PGID: '1' },
        }),
      )
      break
    default:
      console.error(`unknown mode: ${mode}`)
      process.exit(2)
  }
})().catch((e) => {
  console.error('error:', e.message)
  process.exit(1)
})
