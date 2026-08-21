export const IGNORED_DIRECTORIES = new Set([
  '.git',
  '.reviews',
  '.worktrees',
  'artifacts',
  'dist',
  'node_modules',
])

export const PRIVATE_PATH_PATTERNS = [
  /\/Users\//,
  /\/Volumes\//,
  /\/private\//,
  /\/home\//,
  /(?:^|\n)[A-Za-z]:\\/,
]

export const CREDENTIAL_PATTERNS = [
  /(?:^|[^A-Za-z0-9])(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/,
  /(?:^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/,
  /(?:^|[^A-Za-z0-9])AKIA[0-9A-Z]{16}(?:[^A-Za-z0-9]|$)/,
  /BEGIN (?:RSA|OPENSSH|EC|PRIVATE) KEY/,
  /(?:api[_-]?key|token|cookie|secret)\s*[:=]\s*["'][^"'\n]{12,}["']/i,
]

export function forbiddenFileName(name) {
  if (name === 'agentworkos.local.toml.example') return false
  if (name === '.env') return true
  if (name.startsWith('.env.') && name !== '.env.example') return true
  if (/^agentworkos\.local(?:\.|$)/i.test(name)) return true
  if (/\.(?:tgz|log)$/i.test(name)) return true
  return false
}

export function scanPublicText(content) {
  const violations = []
  for (const pattern of PRIVATE_PATH_PATTERNS) {
    if (pattern.test(content)) violations.push(`private path pattern ${pattern}`)
  }
  for (const pattern of CREDENTIAL_PATTERNS) {
    if (pattern.test(content)) violations.push(`credential-like pattern ${pattern}`)
  }
  return violations
}
