import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { scanPublicText } from './public-safe-core-rules.mjs'

const execFileAsync = promisify(execFile)

let history
try {
  history = await execFileAsync('git', ['log', '--all', '--format=', '--patch', '--no-ext-diff'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
} catch (error) {
  console.error('Public history check failed: unable to inspect Git history.')
  process.exitCode = 1
}

if (history !== undefined) {
  const violations = scanPublicText(history.stdout)
  if (violations.length > 0) {
    console.error('Public history check failed: sensitive-looking content was found in Git history.')
    for (const violation of [...new Set(violations)]) console.error(`- ${violation}`)
    process.exitCode = 1
  } else {
    console.log('Public history check passed.')
  }
}
