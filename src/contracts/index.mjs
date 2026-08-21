/**
 * Runtime-neutral contracts for the dsh-control-plane public safe-core.
 *
 * The validator intentionally accepts additive fields so a later minor schema
 * can be read without dropping data. Every accepted value is still required
 * to be plain JSON and to pass the public-safe boundary checks.
 */

export const CONTRACT_NAME = 'dsh-control-plane'
export const CONTRACT_VERSION = '1.0'
export const CONTRACT_KINDS = Object.freeze([
  'runtime',
  'profile',
  'preset',
  'session',
  'plan',
  'artifact',
  'knowledge-reference',
  'scenario',
])

const SCHEMA_VERSION_PATTERN = /^(\d+)\.(\d+)$/
const ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/
const REF_PATTERN = /^(?:fixture|local-config|opaque):\/\/[a-z0-9][a-z0-9._/-]*$/
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const SOURCE_COMMIT_PATTERN = /^[0-9a-f]{40}$/
const HTTPS_URL_PATTERN = /^https:\/\/[^\s]{1,220}$/
const SCENARIO_LICENSES = ['MIT', 'Apache-2.0', 'GPL-3.0', 'BSD-3-Clause', 'CC-BY-4.0', 'CC0-1.0', 'custom', 'unknown']
const PRIVATE_TEXT_PATTERNS = [
  /\/Users\//,
  /\/Volumes\//,
  /\/private\//,
  /\/home\//,
  /(?:^|\n)[A-Za-z]:\\/,
  /(?:^|[^A-Za-z0-9])(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/,
  /(?:^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/,
  /(?:api[_-]?key|token|cookie|secret)\s*[:=]\s*["'][^"'\n]{12,}["']/i,
]

const RULES = {
  runtime: {
    required: ['kind', 'schemaVersion', 'id', 'label', 'adapterId', 'status'],
    fields: {
      kind: { type: 'const', value: 'runtime' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      label: { type: 'label' },
      adapterId: { type: 'id' },
      status: {
        type: 'enum',
        values: ['registered', 'ready', 'starting', 'running', 'stopping', 'stopped', 'degraded', 'error', 'disabled'],
      },
      dshVersion: { type: 'semver' },
      locationRef: { type: 'ref' },
      profileIds: { type: 'idArray' },
      capabilities: { type: 'stringArray' },
    },
  },
  profile: {
    required: ['kind', 'schemaVersion', 'id', 'label', 'runtimeId', 'mode', 'status'],
    fields: {
      kind: { type: 'const', value: 'profile' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      label: { type: 'label' },
      runtimeId: { type: 'id' },
      mode: { type: 'enum', values: ['headless', 'tui', 'web', 'desktop', 'custom'] },
      status: { type: 'enum', values: ['registered', 'ready', 'disabled', 'error'] },
      profileRef: { type: 'ref' },
      presetIds: { type: 'idArray' },
      capabilities: { type: 'stringArray' },
    },
  },
  preset: {
    required: ['kind', 'schemaVersion', 'id', 'label', 'scope', 'permissionMode'],
    fields: {
      kind: { type: 'const', value: 'preset' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      label: { type: 'label' },
      scope: { type: 'enum', values: ['runtime', 'profile', 'session'] },
      profileId: { type: 'id' },
      permissionMode: { type: 'enum', values: ['read-only', 'workspace-write', 'unspecified'] },
      modelRef: { type: 'id' },
      promptRef: { type: 'ref' },
      toolIds: { type: 'idArray' },
    },
  },
  session: {
    required: ['kind', 'schemaVersion', 'id', 'title', 'runtimeId', 'profileId', 'presetId', 'status', 'createdAt', 'updatedAt'],
    fields: {
      kind: { type: 'const', value: 'session' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      title: { type: 'label' },
      runtimeId: { type: 'id' },
      profileId: { type: 'id' },
      presetId: { type: 'id' },
      status: { type: 'enum', values: ['created', 'running', 'paused', 'stopped', 'failed', 'archived'] },
      createdAt: { type: 'timestamp' },
      updatedAt: { type: 'timestamp' },
      planIds: { type: 'idArray' },
      knowledgeReferenceIds: { type: 'idArray' },
    },
  },
  plan: {
    required: ['kind', 'schemaVersion', 'id', 'title', 'status', 'items'],
    fields: {
      kind: { type: 'const', value: 'plan' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      title: { type: 'label' },
      status: { type: 'enum', values: ['draft', 'active', 'blocked', 'completed', 'archived'] },
      items: { type: 'planItems' },
      sessionIds: { type: 'idArray' },
      artifactIds: { type: 'idArray' },
      knowledgeReferenceIds: { type: 'idArray' },
      updatedAt: { type: 'timestamp' },
    },
  },
  artifact: {
    required: ['kind', 'schemaVersion', 'id', 'title', 'artifactType', 'visibility', 'ref'],
    fields: {
      kind: { type: 'const', value: 'artifact' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      title: { type: 'label' },
      artifactType: { type: 'enum', values: ['markdown', 'plan-export', 'index', 'attachment', 'unknown'] },
      visibility: { type: 'enum', values: ['public', 'private', 'unknown'] },
      ref: { type: 'ref' },
      contentHash: { type: 'contentHash' },
      updatedAt: { type: 'timestamp' },
      planIds: { type: 'idArray' },
      knowledgeReferenceIds: { type: 'idArray' },
    },
  },
  'knowledge-reference': {
    required: ['kind', 'schemaVersion', 'id', 'title', 'provider', 'visibility', 'ref'],
    fields: {
      kind: { type: 'const', value: 'knowledge-reference' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      title: { type: 'label' },
      provider: { type: 'enum', values: ['manual', 'file', 'repository', 'url', 'plugin'] },
      visibility: { type: 'enum', values: ['public', 'private', 'unknown'] },
      ref: { type: 'ref' },
      contentHash: { type: 'contentHash' },
      updatedAt: { type: 'timestamp' },
      planIds: { type: 'idArray' },
      artifactIds: { type: 'idArray' },
    },
  },
  scenario: {
    required: ['kind', 'schemaVersion', 'id', 'title', 'adapterId', 'status', 'source', 'planId', 'topics', 'questionSet'],
    fields: {
      kind: { type: 'const', value: 'scenario' },
      schemaVersion: { type: 'schemaVersion' },
      id: { type: 'id' },
      title: { type: 'label' },
      adapterId: { type: 'id' },
      status: { type: 'enum', values: ['available', 'active', 'paused', 'completed', 'disabled', 'error'] },
      source: { type: 'scenarioSource' },
      planId: { type: 'id' },
      sessionIds: { type: 'idArray' },
      artifactIds: { type: 'idArray' },
      knowledgeReferenceIds: { type: 'idArray' },
      topics: { type: 'scenarioTopics' },
      questionSet: { type: 'questionSet' },
    },
  },
}

const REFERENCE_ONLY_FORBIDDEN_KEYS = new Set([
  'content',
  'body',
  'fullText',
  'markdown',
  'markdownContent',
  'messages',
  'question',
  'questionText',
  'answer',
  'answers',
  'choice',
  'explanation',
  'html',
  'code',
  'rawChat',
  'rawContent',
  'transcript',
])

export class ContractValidationError extends Error {
  constructor(errors) {
    super(`Invalid ${CONTRACT_NAME} contract: ${errors.join('; ')}`)
    this.name = 'ContractValidationError'
    this.errors = Object.freeze([...errors])
  }
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function inspectJsonSafe(value, path, seen, errors) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push(`${path} must contain finite numbers`)
    return
  }
  if (typeof value !== 'object') {
    errors.push(`${path} must contain only JSON values`)
    return
  }
  if (seen.has(value)) {
    errors.push(`${path} must not contain cycles`)
    return
  }
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectJsonSafe(item, `${path}[${index}]`, seen, errors))
    seen.delete(value)
    return
  }
  if (!isPlainObject(value)) {
    errors.push(`${path} must contain plain objects only`)
    seen.delete(value)
    return
  }
  for (const [key, item] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype', 'toJSON'].includes(key)) {
      errors.push(`${path}.${key} is not allowed`)
      continue
    }
    inspectJsonSafe(item, `${path}.${key}`, seen, errors)
  }
  seen.delete(value)
}

function inspectPublicText(value, path, seen, errors) {
  if (typeof value === 'string') {
    for (const pattern of PRIVATE_TEXT_PATTERNS) {
      if (pattern.test(value)) errors.push(`${path} crosses the public safe-core boundary`)
    }
    return
  }
  if (value === null || typeof value !== 'object' || seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectPublicText(item, `${path}[${index}]`, seen, errors))
  } else if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (REFERENCE_ONLY_FORBIDDEN_KEYS.has(key)) errors.push(`${path}.${key} is not allowed across the reference-only boundary`)
      inspectPublicText(item, `${path}.${key}`, seen, errors)
    }
  }
  seen.delete(value)
}

function parseVersion(version) {
  if (typeof version !== 'string') return null
  const match = SCHEMA_VERSION_PATTERN.exec(version)
  if (match === null) return null
  return { major: Number(match[1]), minor: Number(match[2]) }
}

export function isCompatibleSchemaVersion(version, current = CONTRACT_VERSION) {
  const candidate = parseVersion(version)
  const baseline = parseVersion(current)
  return candidate !== null && baseline !== null && candidate.major === baseline.major
}

function validateField(value, path, rule, errors) {
  if (rule.type === 'const') {
    if (value !== rule.value) errors.push(`${path} must equal the contract kind`)
    return
  }
  if (rule.type === 'schemaVersion') {
    if (!isCompatibleSchemaVersion(value)) errors.push(`${path} must use a compatible major.minor version`)
    return
  }
  if (rule.type === 'id') {
    if (typeof value !== 'string' || value.length > 120 || !ID_PATTERN.test(value)) errors.push(`${path} must be a lowercase public identifier`)
    return
  }
  if (rule.type === 'label') {
    if (typeof value !== 'string' || value.trim().length === 0 || value.length > 200) errors.push(`${path} must be a non-empty short label`)
    return
  }
  if (rule.type === 'semver') {
    if (typeof value !== 'string' || !SEMVER_PATTERN.test(value)) errors.push(`${path} must be a semantic DSH version`)
    return
  }
  if (rule.type === 'timestamp') {
    if (typeof value !== 'string' || !TIMESTAMP_PATTERN.test(value)) errors.push(`${path} must be an RFC 3339 UTC timestamp`)
    return
  }
  if (rule.type === 'ref') {
    if (typeof value !== 'string' || value.length > 240 || !REF_PATTERN.test(value)) errors.push(`${path} must be an opaque public reference`)
    return
  }
  if (rule.type === 'enum') {
    if (typeof value !== 'string' || !rule.values.includes(value)) errors.push(`${path} must use a supported enum value`)
    return
  }
  if (rule.type === 'stringArray' || rule.type === 'idArray') {
    if (!Array.isArray(value) || value.length > 64) {
      errors.push(`${path} must be an array with at most 64 entries`)
      return
    }
    const itemRule = rule.type === 'idArray' ? { type: 'id' } : { type: 'label' }
    const values = new Set()
    value.forEach((item, index) => {
      validateField(item, `${path}[${index}]`, itemRule, errors)
      if (typeof item === 'string') {
        if (values.has(item)) errors.push(`${path} must not contain duplicate entries`)
        values.add(item)
      }
    })
    return
  }
  if (rule.type === 'contentHash') {
    if (typeof value !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(value)) errors.push(`${path} must be a sha256 reference`)
    return
  }
  if (rule.type === 'scenarioSource') {
    validateScenarioSource(value, path, errors)
    return
  }
  if (rule.type === 'scenarioTopics') {
    validateScenarioTopics(value, path, errors)
    return
  }
  if (rule.type === 'questionSet') {
    validateQuestionSet(value, path, errors)
    return
  }
  if (rule.type === 'planItems') {
    if (!Array.isArray(value) || value.length > 128) {
      errors.push(`${path} must be an array with at most 128 items`)
      return
    }
    const ids = new Set()
    value.forEach((item, index) => {
      const itemPath = `${path}[${index}]`
      if (!isPlainObject(item)) {
        errors.push(`${itemPath} must be a plain object`)
        return
      }
      if (typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) errors.push(`${itemPath}.id must be a lowercase public identifier`)
      if (ids.has(item.id)) errors.push(`${path} must not contain duplicate item ids`)
      ids.add(item.id)
      if (typeof item.title !== 'string' || item.title.trim().length === 0 || item.title.length > 200) errors.push(`${itemPath}.title must be a non-empty short label`)
      if (!['todo', 'in-progress', 'blocked', 'done', 'skipped'].includes(item.status)) errors.push(`${itemPath}.status must use a supported item status`)
      if (item.dependsOn !== undefined) validateField(item.dependsOn, `${itemPath}.dependsOn`, { type: 'idArray' }, errors)
    })
  }
}

function validateScenarioSource(value, path, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${path} must be a plain source metadata object`)
    return
  }
  if (!['repository', 'fixture'].includes(value.sourceType)) errors.push(`${path}.sourceType must use a supported source type`)
  if (typeof value.commit !== 'string' || !SOURCE_COMMIT_PATTERN.test(value.commit)) errors.push(`${path}.commit must be a bounded lowercase commit id`)
  if (typeof value.license !== 'string' || !SCENARIO_LICENSES.includes(value.license)) errors.push(`${path}.license must use a supported license status`)
  if (value.sourceType === 'repository') {
    if (typeof value.repositoryUrl !== 'string' || !HTTPS_URL_PATTERN.test(value.repositoryUrl)) errors.push(`${path}.repositoryUrl must be an https URL`)
  } else if (typeof value.sourceRef !== 'string' || !REF_PATTERN.test(value.sourceRef)) {
    errors.push(`${path}.sourceRef must be an opaque fixture reference`)
  }
  if (value.release !== undefined && (typeof value.release !== 'string' || value.release.length === 0 || value.release.length > 120)) {
    errors.push(`${path}.release must be a bounded release label`)
  }
}

function validateScenarioTopics(value, path, errors) {
  if (!Array.isArray(value) || value.length > 64) {
    errors.push(`${path} must be an array with at most 64 topics`)
    return
  }
  const ids = new Set()
  value.forEach((topic, index) => {
    const topicPath = `${path}[${index}]`
    if (!isPlainObject(topic)) {
      errors.push(`${topicPath} must be a plain object`)
      return
    }
    if (typeof topic.id !== 'string' || !ID_PATTERN.test(topic.id)) errors.push(`${topicPath}.id must be a lowercase public identifier`)
    if (ids.has(topic.id)) errors.push(`${path} must not contain duplicate topic ids`)
    ids.add(topic.id)
    if (typeof topic.title !== 'string' || topic.title.trim().length === 0 || topic.title.length > 200) errors.push(`${topicPath}.title must be a non-empty short label`)
    if (!Number.isInteger(topic.questionCount) || topic.questionCount < 0 || topic.questionCount > 10000) errors.push(`${topicPath}.questionCount must be between 0 and 10000`)
    if (!Number.isInteger(topic.answeredCount) || topic.answeredCount < 0 || topic.answeredCount > (Number.isInteger(topic.questionCount) ? topic.questionCount : 10000)) errors.push(`${topicPath}.answeredCount must not exceed questionCount`)
    if (!Number.isInteger(topic.progress) || topic.progress < 0 || topic.progress > 100) errors.push(`${topicPath}.progress must be between 0 and 100`)
    if (!['todo', 'in-progress', 'completed'].includes(topic.status)) errors.push(`${topicPath}.status must use a supported topic status`)
  })
}

function validateQuestionSet(value, path, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${path} must be a plain question-set summary`)
    return
  }
  if (!Number.isInteger(value.total) || value.total < 0 || value.total > 10000) errors.push(`${path}.total must be between 0 and 10000`)
  if (!Number.isInteger(value.answered) || value.answered < 0 || value.answered > (Number.isInteger(value.total) ? value.total : 10000)) errors.push(`${path}.answered must not exceed total`)
  if (!['practice', 'interview', 'mixed'].includes(value.mode)) errors.push(`${path}.mode must use a supported question-set mode`)
  validateField(value.topicIds, `${path}.topicIds`, { type: 'idArray' }, errors)
}

export function validateContract(value, expectedKind) {
  const errors = []
  inspectJsonSafe(value, '$', new Set(), errors)
  inspectPublicText(value, '$', new Set(), errors)
  if (!isPlainObject(value)) {
    errors.push('$ must be a plain object')
    return errors
  }
  const kind = expectedKind ?? value.kind
  if (!CONTRACT_KINDS.includes(kind)) {
    errors.push('kind must be one of the public contract kinds')
    return errors
  }
  const rules = RULES[kind]
  for (const required of rules.required) {
    if (!hasOwn(value, required)) errors.push(`${required} is required`)
  }
  for (const [field, rule] of Object.entries(rules.fields)) {
    if (hasOwn(value, field)) validateField(value[field], `$.${field}`, rule, errors)
  }
  if (expectedKind !== undefined && value.kind !== expectedKind) errors.push('kind does not match the requested contract')
  return errors
}

export function assertValidContract(value, expectedKind) {
  const errors = validateContract(value, expectedKind)
  if (errors.length > 0) throw new ContractValidationError(errors)
  return value
}

export function serializeContract(value, expectedKind) {
  assertValidContract(value, expectedKind)
  return JSON.stringify(value)
}

export function parseContract(serialized, expectedKind) {
  if (typeof serialized !== 'string') throw new ContractValidationError(['serialized contract must be a string'])
  let value
  try {
    value = JSON.parse(serialized)
  } catch {
    throw new ContractValidationError(['serialized contract must be valid JSON'])
  }
  assertValidContract(value, expectedKind)
  return value
}

export function listContractKinds() {
  return [...CONTRACT_KINDS]
}
