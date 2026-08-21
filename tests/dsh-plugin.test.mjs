import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const root = new URL('../', import.meta.url)
const rootPath = decodeURIComponent(root.pathname)

async function json(relativePath) {
  return JSON.parse(await readFile(join(rootPath, relativePath), 'utf8'))
}

test('the root package is one installable DSH Bundle', async () => {
  const manifest = await json('package.json')
  const patch = await readFile(join(rootPath, 'cordis.patch.yml'), 'utf8')
  assert.deepEqual(manifest.dsh.bundle, { patch: './cordis.patch.yml' })
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.deepEqual(manifest.exports, {
    '.': './lib/index.js',
    './bridge': './lib/bridge.js',
    './scenarios': './lib/scenarios.js',
    './client': './lib/client.js',
    './typert': './lib/typert.host.js',
    './package.json': './package.json',
  })
  assert.match(patch, /id: dsh-control-plane\n\s+name: dsh-control-plane/)
  assert.doesNotMatch(patch, /dsh-control-plane-(?:host|remote-client|runtime-catalog|session-board|plan-panel)/)
  assert.equal(manifest.dependencies.zod, '^4.4.3')
  assert.equal(manifest.dependencies['dsh-control-plane-host'], undefined)
})

test('the public client bundle contains independently disposable optional panels', async () => {
  const manifest = await json('package.json')
  assert.ok(existsSync(join(rootPath, manifest.exports['./client'])))
  const client = await readFile(join(rootPath, manifest.exports['./client']), 'utf8')
  assert.match(client, /window\.__ModuleLoader__\.load/)
  assert.match(client, /settings\.plugins\.tab/)
  assert.match(client, /dsh-control-plane-runtime-catalog/)
  assert.match(client, /dsh-control-plane-session-board/)
  assert.match(client, /dsh-control-plane-plan-panel/)
  assert.match(client, /dsh-control-plane-artifact-board/)
  assert.match(client, /dsh-control-plane-knowledge-reference-catalog/)
  assert.match(client, /dsh-control-plane-scenario-catalog/)
  assert.match(client, /controlPlane\/artifactBoard/)
  assert.match(client, /controlPlane\/knowledgeReferenceCatalog/)
  assert.match(client, /controlPlane\/scenarioCatalog/)
  assert.match(client, /ctx\.slots\.inject/)
  assert.match(client, /ctx\.effect/)
  assert.doesNotMatch(client, /(?:\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{20,})/)
  assert.doesNotMatch(client, /(?:shell\s*:\s*true|execSync|spawnSync)/)
})

test('root Host Typert artifact exposes only bounded JSON-safe projections', async () => {
  const { TYPERT } = await import('../lib/typert.host.js')
  assert.equal(TYPERT.package, 'dsh-control-plane')
  assert.equal(TYPERT.face, 'host')
  assert.equal(TYPERT.invocations.length, 6)
  for (const invocation of TYPERT.invocations) {
    assert.deepEqual(invocation.parameters, [])
    assert.equal(invocation.invocation.kind, 'direct')
    assert.equal(invocation.result.mode, 'strict')
  }
  const runtimeCatalog = TYPERT.invocations[0].result.schema.parse({
    runtimes: [{
      runtimeId: 'runtime.fixture.official',
      adapterId: 'official-dsh',
      profileId: 'profile.fixture.web',
      status: 'ready',
      summary: 'synthetic fixture',
    }],
  })
  assert.equal(runtimeCatalog.runtimes[0].runtimeId, 'runtime.fixture.official')
  assert.throws(() => TYPERT.invocations[0].result.schema.parse({
    runtimes: [{
      runtimeId: 'runtime.fixture.official',
      adapterId: 'official-dsh',
      profileId: 'profile.fixture.web',
      status: 'ready',
      summary: 'x'.repeat(241),
    }],
  }))
  const artifactBoard = TYPERT.invocations.find((invocation) => invocation.method === 'artifactBoard')
  const knowledgeCatalog = TYPERT.invocations.find((invocation) => invocation.method === 'knowledgeReferenceCatalog')
  const scenarioCatalog = TYPERT.invocations.find((invocation) => invocation.method === 'scenarioCatalog')
  assert.deepEqual(artifactBoard.result.schema.parse({ artifacts: [] }), { artifacts: [] })
  assert.deepEqual(knowledgeCatalog.result.schema.parse({ references: [] }), { references: [] })
  assert.deepEqual(scenarioCatalog.result.schema.parse({ scenarios: [] }), { scenarios: [] })
  const scenario = {
    scenarioId: 'scenario.fixture.interview',
    adapterId: 'interview-learning',
    title: 'Synthetic interview learning scenario',
    status: 'active',
    source: {
      sourceType: 'repository',
      repositoryUrl: 'https://github.com/Harzva/Agent-Job-Interview',
      commit: 'c073c8e0c026d5e38064136062641d86f244012e',
      license: 'unknown',
    },
    planId: 'plan.fixture.interview',
    sessionIds: [],
    artifactIds: [],
    knowledgeReferenceIds: [],
    topics: [],
    questionSet: { total: 0, answered: 0, mode: 'practice', topicIds: [] },
  }
  assert.equal(scenarioCatalog.result.schema.parse({ scenarios: [scenario] }).scenarios[0].source.commit.length, 40)
  assert.throws(() => scenarioCatalog.result.schema.parse({
    scenarios: [{ ...scenario, source: { ...scenario.source, commit: 'c073c8e' } }],
  }))
})

test('Host implementation publishes a visible Typert Remote binding', async () => {
  const source = await readFile(join(rootPath, 'packages/host/lib/index.js'), 'utf8')
  assert.match(source, /extends TypertRemoteService/)
  assert.match(source, /super\(ctx, "controlPlane"\)/)
  assert.match(source, /static inject = \[\]/)
  assert.match(source, /createReferenceSnapshot/)
})
