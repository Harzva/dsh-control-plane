#!/usr/bin/env node

import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const args = process.argv.slice(2)
const profileIndex = args.indexOf('--profile')
const profileName = profileIndex >= 0 ? args[profileIndex + 1] : 'unknown'
const home = process.env.DSH_HOME

if (typeof home !== 'string' || home.length === 0) process.exit(3)

await mkdir(home, { recursive: true })
const marker = join(home, 'synthetic-runtime.marker')

if (args.includes('--dump-config')) {
  console.log('synthetic profile dump')
  process.exit(0)
}

if (profileName === 'fail') {
  console.error('synthetic fixture failure')
  process.exit(7)
}

await writeFile(marker, 'running\n', 'utf8')

async function cleanup() {
  try {
    await unlink(marker)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    void cleanup().then(() => process.exit(0)).catch(() => process.exit(1))
  })
}

setInterval(() => {}, 1000)
