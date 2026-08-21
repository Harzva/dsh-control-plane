import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import {
  ReferenceBridgeError,
  createReferenceOnlyProvider,
  createReferenceSnapshot,
} from '../src/bridge/index.mjs'

const fixtureDirectory = fileURLToPath(new URL('../examples/contracts/', import.meta.url))

async function fixture(name) {
  return JSON.parse(await readFile(join(fixtureDirectory, name), 'utf8'))
}

test('reference snapshot resolves plan, artifact, and knowledge links in both directions', async () => {
  const [plan, artifact, knowledgeReference] = await Promise.all([
    fixture('plan.fixture.json'),
    fixture('artifact.fixture.json'),
    fixture('knowledge-reference.fixture.json'),
  ])
  const snapshot = createReferenceSnapshot({ plans: [plan], artifacts: [artifact], knowledgeReferences: [knowledgeReference] })
  assert.deepEqual(snapshot.plans[0].artifactIds, [artifact.id])
  assert.deepEqual(snapshot.plans[0].knowledgeReferenceIds, [knowledgeReference.id])
  assert.deepEqual(snapshot.artifacts[0].planIds, [plan.id])
  assert.deepEqual(snapshot.artifacts[0].knowledgeReferenceIds, [knowledgeReference.id])
  assert.deepEqual(snapshot.knowledgeReferences[0].planIds, [plan.id])
  assert.deepEqual(snapshot.knowledgeReferences[0].artifactIds, [artifact.id])
  for (const value of [snapshot.plans[0], snapshot.artifacts[0], snapshot.knowledgeReferences[0]]) {
    assert.equal(Object.hasOwn(value, 'content'), false)
    assert.equal(Object.hasOwn(value, 'body'), false)
    assert.equal(Object.hasOwn(value, 'transcript'), false)
  }
})

test('reference-only provider returns metadata and has no synchronization operation', async () => {
  const reference = await fixture('knowledge-reference.fixture.json')
  const provider = createReferenceOnlyProvider({ providerId: 'repository', references: [reference] })
  assert.deepEqual(await provider.listReferences(), [reference])
  assert.deepEqual(await provider.describeReference(reference.id), reference)
  assert.equal(await provider.describeReference('knowledge.fixture.missing'), null)
  assert.equal('sync' in provider, false)
})

test('bridge rejects unresolved links and provider mismatches before projection', async () => {
  const [plan, reference] = await Promise.all([
    fixture('plan.fixture.json'),
    fixture('knowledge-reference.fixture.json'),
  ])
  assert.throws(() => createReferenceSnapshot({ plans: [plan], knowledgeReferences: [reference] }), ReferenceBridgeError)
  assert.throws(() => createReferenceOnlyProvider({ providerId: 'file', references: [reference] }), ReferenceBridgeError)
})
