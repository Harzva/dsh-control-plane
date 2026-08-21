import { spawn } from 'node:child_process'
import { isAbsolute } from 'node:path'

import { scanPublicText } from './public-safe-core-rules.mjs'

const MAX_OUTPUT_BYTES = 2 * 1024 * 1024

function parseArgs(argv) {
  const options = { expect: 'present', patches: [], profile: 'web' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--dsh') options.dsh = argv[++index]
    else if (argument === '--home') options.home = argv[++index]
    else if (argument === '--profile') options.profile = argv[++index]
    else if (argument === '--patch') options.patches.push(argv[++index])
    else if (argument === '--expect') options.expect = argv[++index]
    else throw new TypeError(`unknown option: ${argument}`)
  }
  return options
}

function requireAbsolute(value, name) {
  if (typeof value !== 'string' || !isAbsolute(value)) throw new TypeError(`${name} must be an absolute local path`)
  return value
}

function run(executable, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: process.cwd(),
      env,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    const append = (chunk) => {
      output += String(chunk)
      if (output.length > MAX_OUTPUT_BYTES) output = output.slice(-MAX_OUTPUT_BYTES)
    }
    child.stdout.on('data', append)
    child.stderr.on('data', append)
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, output }))
  })
}

const options = parseArgs(process.argv.slice(2))
const executable = requireAbsolute(options.dsh ?? process.env.DSH_BIN, '--dsh')
const home = requireAbsolute(options.home ?? process.env.DSH_HOME, '--home')
if (!/^[A-Za-z][A-Za-z0-9._-]{0,119}$/.test(options.profile)) throw new TypeError('--profile must be a bounded DSH profile identifier')
const args = ['--profile', options.profile]
for (const patch of options.patches) args.push('--patch', requireAbsolute(patch, '--patch'))
args.push('--dump-config')

const result = await run(executable, args, {
  ...process.env,
  DSH_HOME: home,
  DSH_PERMISSION_MODE: 'read-only',
})
if (result.code !== 0) {
  throw new Error(`DSH profile smoke failed with ${result.signal ?? `exit ${result.code}`}`)
}
if (scanPublicText(result.output).length > 0) {
  throw new Error('DSH profile smoke failed: composed profile output crosses the public safe-core boundary')
}
if (!['present', 'absent'].includes(options.expect)) throw new TypeError('--expect must be present or absent')
const hasLoader = /\bid:\s*dsh-control-plane\b/.test(result.output) && /\bname:\s*dsh-control-plane\b/.test(result.output)
if (options.expect === 'present' && !hasLoader) {
  throw new Error('DSH profile smoke failed: dsh-control-plane loader row was not present')
}
if (options.expect === 'absent' && hasLoader) {
  throw new Error('DSH profile smoke failed: dsh-control-plane loader row was unexpectedly present')
}
console.log(`DSH profile smoke passed: ${options.profile}; dsh-control-plane loader ${options.expect}`)
