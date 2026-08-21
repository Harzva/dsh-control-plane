import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import {
  CONTRACT_KINDS,
  CONTRACT_VERSION,
  ContractValidationError,
  assertValidContract,
  isCompatibleSchemaVersion,
  listContractKinds,
  parseContract,
  serializeContract,
  validateContract,
} from '../src/contracts/index.mjs'

const fixtureDirectory = fileURLToPath(new URL('../examples/contracts/', import.meta.url))
const schemaDirectory = fileURLToPath(new URL('../schemas/', import.meta.url))
const fixtureKinds = [
  ['runtime.fixture.json', 'runtime'],
  ['profile.fixture.json', 'profile'],
  ['preset.fixture.json', 'preset'],
  ['session.fixture.json', 'session'],
  ['plan.fixture.json', 'plan'],
  ['artifact.fixture.json', 'artifact'],
  ['knowledge-reference.fixture.json', 'knowledge-reference'],
  ['scenario.fixture.json', 'scenario'],
]

async function readFixture(fileName) {
  return JSON.parse(await readFile(join(fixtureDirectory, fileName), 'utf8'))
}

test('publishes the eight runtime-neutral contract kinds', () => {
  assert.deepEqual(listContractKinds(), CONTRACT_KINDS)
  assert.deepEqual(CONTRACT_KINDS, ['runtime', 'profile', 'preset', 'session', 'plan', 'artifact', 'knowledge-reference', 'scenario'])
})

for (const [fileName, kind] of fixtureKinds) {
  test(`${kind} fixture validates and round-trips as JSON`, async () => {
    const fixture = await readFixture(fileName)
    assert.deepEqual(validateContract(fixture, kind), [])
    const serialized = serializeContract(fixture, kind)
    assert.deepEqual(parseContract(serialized, kind), fixture)
  })
}

test('same-major minor versions are additive-compatible and preserve unknown fields', async () => {
  const fixture = await readFixture('runtime.fixture.json')
  const futureMinor = {
    ...fixture,
    schemaVersion: '1.7',
    futureField: { enabled: true, labels: ['synthetic'] },
  }
  assert.equal(isCompatibleSchemaVersion('1.7'), true)
  assert.equal(isCompatibleSchemaVersion('2.0'), false)
  assert.deepEqual(parseContract(serializeContract(futureMinor, 'runtime'), 'runtime'), futureMinor)
})

test('synthetic fixture links resolve without loading private content', async () => {
  const fixtures = new Map()
  for (const [fileName, kind] of fixtureKinds) fixtures.set(kind, await readFixture(fileName))
  const runtime = fixtures.get('runtime')
  const profile = fixtures.get('profile')
  const preset = fixtures.get('preset')
  const session = fixtures.get('session')
  const plan = fixtures.get('plan')
  const artifact = fixtures.get('artifact')
  const knowledge = fixtures.get('knowledge-reference')
  const scenario = fixtures.get('scenario')
  assert.ok(runtime.profileIds.includes(profile.id))
  assert.equal(profile.runtimeId, runtime.id)
  assert.ok(profile.presetIds.includes(preset.id))
  assert.equal(preset.profileId, profile.id)
  assert.equal(session.runtimeId, runtime.id)
  assert.equal(session.profileId, profile.id)
  assert.equal(session.presetId, preset.id)
  assert.ok(session.planIds.includes(plan.id))
  assert.ok(session.knowledgeReferenceIds.includes(knowledge.id))
  assert.ok(plan.sessionIds.includes(session.id))
  assert.ok(plan.artifactIds.includes(artifact.id))
  assert.ok(plan.knowledgeReferenceIds.includes(knowledge.id))
  assert.ok(artifact.planIds.includes(plan.id))
  assert.ok(artifact.knowledgeReferenceIds.includes(knowledge.id))
  assert.ok(knowledge.planIds.includes(plan.id))
  assert.ok(knowledge.artifactIds.includes(artifact.id))
  assert.equal(scenario.planId, plan.id)
  assert.ok(scenario.sessionIds.includes(session.id))
  assert.ok(scenario.artifactIds.includes(artifact.id))
  assert.ok(scenario.knowledgeReferenceIds.includes(knowledge.id))
  assert.equal(scenario.questionSet.total, 100)
  assert.equal(knowledge.visibility, 'public')
  for (const fixture of fixtures.values()) {
    assert.equal(Object.hasOwn(fixture, 'content'), false)
    assert.equal(Object.hasOwn(fixture, 'transcript'), false)
  }
})

test('rejects a major version change, kind mismatch, and missing required fields', async () => {
  const fixture = await readFixture('profile.fixture.json')
  assert.throws(() => assertValidContract({ ...fixture, schemaVersion: '2.0' }, 'profile'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, kind: 'runtime' }, 'profile'), ContractValidationError)
  const { label: _label, ...missingLabel } = fixture
  assert.throws(() => assertValidContract(missingLabel, 'profile'), ContractValidationError)
})

test('rejects non-JSON values, cycles, and prototype-bearing objects', async () => {
  const fixture = await readFixture('runtime.fixture.json')
  assert.throws(() => assertValidContract({ ...fixture, extra: undefined }, 'runtime'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, extra: Number.NaN }, 'runtime'), ContractValidationError)
  const cyclic = { ...fixture }
  cyclic.extra = cyclic
  assert.throws(() => assertValidContract(cyclic, 'runtime'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, extra: new Date(0) }, 'runtime'), ContractValidationError)
})

test('matches schema length limits for identifiers and opaque references', async () => {
  const fixture = await readFixture('runtime.fixture.json')
  assert.throws(() => assertValidContract({ ...fixture, id: 'a' + 'b'.repeat(120) }, 'runtime'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, locationRef: 'fixture://' + 'a'.repeat(240) }, 'runtime'), ContractValidationError)
})

test('rejects private paths and credential-shaped values at the contract boundary', async () => {
  const fixture = await readFixture('runtime.fixture.json')
  const privatePath = ['', 'Users', 'fixture', 'runtime'].join('/')
  const credentialLike = ['sk-', 'x'.repeat(20)].join('')
  assert.throws(() => assertValidContract({ ...fixture, locationRef: privatePath }, 'runtime'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, label: credentialLike }, 'runtime'), ContractValidationError)
})

test('rejects raw content fields across the reference-only contract boundary', async () => {
  const fixture = await readFixture('knowledge-reference.fixture.json')
  assert.throws(() => assertValidContract({ ...fixture, content: 'private markdown body' }, 'knowledge-reference'), ContractValidationError)
  assert.throws(() => assertValidContract({ ...fixture, transcript: [] }, 'knowledge-reference'), ContractValidationError)
  const scenario = await readFixture('scenario.fixture.json')
  assert.throws(() => assertValidContract({ ...scenario, topics: [{ ...scenario.topics[0], question: 'raw question text' }] }, 'scenario'), ContractValidationError)
})

test('rejects scenarios without trustworthy source provenance', async () => {
  const fixture = await readFixture('scenario.fixture.json')
  const { commit: _commit, ...missingCommitSource } = fixture.source
  assert.throws(
    () => assertValidContract({ ...fixture, source: missingCommitSource }, 'scenario'),
    ContractValidationError,
  )
  assert.throws(
    () => assertValidContract({ ...fixture, source: { ...fixture.source, license: 'not-a-license' } }, 'scenario'),
    ContractValidationError,
  )
  assert.throws(
    () => assertValidContract({ ...fixture, source: { ...fixture.source, commit: 'c073c8e' } }, 'scenario'),
    ContractValidationError,
  )
})

test('rejects malformed serialized JSON without exposing values in the error', () => {
  assert.throws(() => parseContract('{', 'runtime'), (error) => {
    assert.ok(error instanceof ContractValidationError)
    assert.match(error.message, /valid JSON/)
    return true
  })
})

test('each public JSON schema is parseable and names its contract kind', async () => {
  const files = (await readdir(schemaDirectory)).filter((file) => file.endsWith('.schema.json'))
  assert.deepEqual(files.sort(), [
    'artifact.schema.json',
    'common.schema.json',
    'knowledge-reference.schema.json',
    'plan.schema.json',
    'preset.schema.json',
    'profile.schema.json',
    'runtime.schema.json',
    'scenario.schema.json',
    'session.schema.json',
  ])
  for (const file of files) {
    const schema = JSON.parse(await readFile(join(schemaDirectory, file), 'utf8'))
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema')
    assert.match(schema.$id, /^https:\/\/github\.com\/Harzva\/dsh-control-plane\//)
    if (file !== 'common.schema.json') {
      assert.equal(schema.$ref, '#/$defs/' + (file === 'knowledge-reference.schema.json' ? 'knowledgeReference' : file.replace('.schema.json', '')))
      assert.ok(schema.$defs)
    }
  }
})
