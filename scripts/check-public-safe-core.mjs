import { readFile, readdir, stat } from 'node:fs/promises'
import { basename, dirname, extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const ignoredDirectories = new Set([
  '.git',
  '.reviews',
  '.worktrees',
  'artifacts',
  'dist',
  'node_modules',
])

const privatePathPatterns = [
  /\/Users\//,
  /\/Volumes\//,
  /\/private\//,
  /\/home\//,
  /(?:^|\n)[A-Za-z]:\\/,
]

const credentialPatterns = [
  /(?:^|[^A-Za-z0-9])(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/,
  /(?:^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/,
  /(?:^|[^A-Za-z0-9])AKIA[0-9A-Z]{16}(?:[^A-Za-z0-9]|$)/,
  /BEGIN (?:RSA|OPENSSH|EC|PRIVATE) KEY/,
  /(?:api[_-]?key|token|cookie|secret)\s*[:=]\s*["'][^"'\n]{12,}["']/i,
]

const forbiddenNames = [
  '.env',
  'agentworkos.local.toml',
]

const errors = []

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue
    const path = join(directory, entry.name)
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
  if (forbiddenNames.includes(name) || extname(name) === '.tgz' || extname(name) === '.log') {
    errors.push(`${relativePath}: forbidden local artifact name`)
  }

  const info = await stat(path)
  if (info.size > 2 * 1024 * 1024) {
    errors.push(`${relativePath}: public scaffold file is unexpectedly large`)
    return
  }

  const content = await readFile(path, 'utf8')
  for (const pattern of privatePathPatterns) {
    if (pattern.test(content)) errors.push(`${relativePath}: private path pattern ${pattern}`)
  }
  for (const pattern of credentialPatterns) {
    if (pattern.test(content)) errors.push(`${relativePath}: credential-like pattern ${pattern}`)
  }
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
