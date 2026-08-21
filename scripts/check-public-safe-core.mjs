import { readFile, readdir, stat } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  IGNORED_DIRECTORIES,
  forbiddenFileName,
  scanPublicText,
} from './public-safe-core-rules.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

const errors = []

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) continue
    const path = join(directory, entry.name)
    if (entry.isSymbolicLink()) {
      errors.push(`${relative(root, path)}: symbolic links are not allowed in the public safe-core`)
      continue
    }
    if (entry.isDirectory()) {
      await walk(path)
      continue
    }
    await inspectFile(path)
  }
}

async function inspectFile(path) {
  const name = basename(path)
  const relativePath = relative(root, path)
  if (forbiddenFileName(name)) {
    errors.push(`${relativePath}: forbidden local artifact name`)
  }

  const info = await stat(path)
  if (info.size > 2 * 1024 * 1024) {
    errors.push(`${relativePath}: public scaffold file is unexpectedly large`)
    return
  }

  const content = await readFile(path, 'utf8')
  for (const violation of scanPublicText(content)) errors.push(`${relativePath}: ${violation}`)
  if (!content.endsWith('\n')) errors.push(`${relativePath}: missing final newline`)
  if (/[ \t]+\n/.test(content)) errors.push(`${relativePath}: trailing whitespace`)
}

await walk(root)

if (errors.length > 0) {
  console.error('Public safe-core check failed:')
  for (const error of errors) console.error(`- ${error}`)
  process.exitCode = 1
} else {
  console.log('Public safe-core check passed.')
}
