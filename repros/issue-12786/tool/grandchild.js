#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const outFile = process.argv[2]

if (process.env.DELAYED_PGID === '1') {
  // Defer the write into a setsid'd grandchild; this grandchild then exits.
  setTimeout(() => {
    spawn(
      'setsid',
      [
        'node',
        '-e',
        `setTimeout(() => { require("fs").writeFileSync(${JSON.stringify(outFile)}, "module.exports={ok:true};\\n"); process.exit(0); }, 350);`,
      ],
      { stdio: 'ignore', detached: true },
    ).unref()
    process.exit(0)
  }, 50)
} else {
  setTimeout(() => {
    fs.mkdirSync(path.dirname(outFile), { recursive: true })
    fs.writeFileSync(outFile, 'module.exports={ok:true};\n')
    process.exit(0)
  }, 400)
}
