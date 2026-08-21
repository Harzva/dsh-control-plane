import assert from 'node:assert/strict'
import { chmod, copyFile, mkdir, mkdtemp, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import {
  RuntimeManager,
  RuntimeManagerError,
  createHarvisDevDshAdapter,
  createOfficialDshAdapter,
  createZhitroDshAdapter,
} from '../src/runtime/index.mjs'

const childSource = fileURLToPath(new URL('./fixtures/runtime-child.mjs', import.meta.url))

async function createTestEnvironment() {
  const stateRoot = await mkdtemp(join(tmpdir(), 'dsh-control-plane-runtime-'))
  const executable = join(stateRoot, 'runtime-child')
  await copyFile(childSource, executable)
  await chmod(executable, 0o755)
  return { stateRoot, executable }
}

function runtime(id, adapterId, profileId) {
  return {
    kind: 'runtime',
    schemaVersion: '1.0',
    id,
    label: `${adapterId} fixture`,
    adapterId,
    status: 'registered',
    locationRef: `fixture://runtime/${id}`,
    profileIds: [profileId],
    capabilities: ['inspect', 'start', 'stop', 'health'],
  }
}

function profile(id, runtimeId) {
  return {
    kind: 'profile',
    schemaVersion: '1.0',
    id,
    label: `${id} fixture profile`,
    runtimeId,
    mode: 'headless',
    status: 'registered',
    profileRef: `fixture://profile/${id}`,
  }
}

function createManager(stateRoot, executable) {
  return new RuntimeManager({
    stateRoot,
    stopTimeoutMs: 800,
    adapters: [
      createOfficialDshAdapter({ executable }),
      createZhitroDshAdapter({ executable }),
      createHarvisDevDshAdapter({ executable }),
    ],
  })
}

async function waitFor(condition, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await condition()) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('bounded test wait expired')
}

test('allowlisted adapters generate fixed direct-spawn invocations', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const adapter = createOfficialDshAdapter({ executable })
  const invocation = adapter.createInvocation('start', {
    profileName: 'fixture',
    isolatedHome: join(stateRoot, 'isolated-home'),
  })
  assert.deepEqual(invocation.args, ['--profile', 'fixture'])
  assert.equal(invocation.shell, false)
  assert.equal(Object.hasOwn(invocation, 'executable'), false)
  assert.equal(Object.hasOwn(invocation, 'cwd'), false)
  assert.equal(Object.hasOwn(invocation, 'env'), false)
  assert.equal(Object.hasOwn(invocation, 'command'), false)
  assert.equal(Object.hasOwn(invocation, 'extraArgs'), false)
})

test('isolates homes and starts/stops all three named adapters without residual locks', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const manager = createManager(stateRoot, executable)
  const records = [
    ['runtime.fixture.official', 'official-dsh', 'profile.fixture.official', 'official'],
    ['runtime.fixture.zhitro', 'zhitro-dsh', 'profile.fixture.zhitro', 'zhitro'],
    ['runtime.fixture.harvis', 'harvis-dev-dsh', 'profile.fixture.harvis', 'harvis'],
  ]
  for (const [runtimeId, adapterId, profileId, profileName] of records) {
    manager.registerRuntime(runtime(runtimeId, adapterId, profileId))
    manager.registerProfile(profile(profileId, runtimeId), { profileName })
  }

  try {
    const inspected = await manager.inspectProfile('runtime.fixture.official', 'profile.fixture.official')
    assert.equal(inspected.ok, true)
    assert.equal(inspected.summary, 'profile inspection completed successfully')

    await Promise.all(records.map(([runtimeId, , profileId]) => manager.start(runtimeId, profileId)))
    for (const [runtimeId] of records) {
      await waitFor(() => manager.health(runtimeId).status === 'running')
      await waitFor(async () => stat(join(stateRoot, runtimeId, 'dsh-home', 'synthetic-runtime.marker')).then(() => true).catch(() => false))
    }

    const stopped = await manager.stopAll()
    assert.equal(stopped.length, records.length)
    for (const [runtimeId] of records) {
      assert.equal(manager.health(runtimeId).status, 'stopped')
      await assert.rejects(stat(join(stateRoot, runtimeId, '.runtime.lock')), { code: 'ENOENT' })
      await waitFor(async () => stat(join(stateRoot, runtimeId, 'dsh-home', 'synthetic-runtime.marker')).then(() => false).catch((error) => error.code === 'ENOENT'))
    }
  } finally {
    await manager.stopAll()
  }
})

test('a failed Runtime does not block a healthy Runtime', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const manager = createManager(stateRoot, executable)
  manager.registerRuntime(runtime('runtime.fixture.failed', 'official-dsh', 'profile.fixture.failed'))
  manager.registerProfile(profile('profile.fixture.failed', 'runtime.fixture.failed'), { profileName: 'fail' })
  manager.registerRuntime(runtime('runtime.fixture.healthy', 'zhitro-dsh', 'profile.fixture.healthy'))
  manager.registerProfile(profile('profile.fixture.healthy', 'runtime.fixture.healthy'), { profileName: 'healthy' })

  try {
    await Promise.all([
      manager.start('runtime.fixture.failed', 'profile.fixture.failed'),
      manager.start('runtime.fixture.healthy', 'profile.fixture.healthy'),
    ])
    await waitFor(() => manager.health('runtime.fixture.failed').status === 'error')
    assert.equal(manager.health('runtime.fixture.failed').errorCode, 'nonzero-exit')
    await waitFor(() => manager.health('runtime.fixture.healthy').status === 'running')
  } finally {
    await manager.stopAll()
  }
})

test('rejects unknown or spoofed adapters and does not expose launch configuration', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const manager = new RuntimeManager({ stateRoot })
  assert.throws(() => manager.registerRuntime(runtime('runtime.fixture.unknown', 'unknown-dsh', 'profile.fixture.unknown')), TypeError)
  const realAdapter = createOfficialDshAdapter({ executable })
  const spoofed = { ...realAdapter, id: 'official-dsh' }
  assert.throws(() => new RuntimeManager({ stateRoot, adapters: [spoofed] }), TypeError)

  const configured = createManager(stateRoot, executable)
  const record = runtime('runtime.fixture.private-config', 'official-dsh', 'profile.fixture.private-config')
  configured.registerRuntime(record)
  configured.registerProfile(profile('profile.fixture.private-config', record.id), { profileName: 'fixture' })
  const listed = configured.listRuntimes()[0]
  assert.equal(Object.hasOwn(listed, 'executable'), false)
  assert.equal(Object.hasOwn(listed, 'profileName'), false)
  assert.equal(Object.hasOwn(listed, 'isolatedHome'), false)
})

test('recovers a stale lock owned by a dead manager process', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const manager = createManager(stateRoot, executable)
  const record = runtime('runtime.fixture.stale', 'official-dsh', 'profile.fixture.stale')
  manager.registerRuntime(record)
  manager.registerProfile(profile('profile.fixture.stale', record.id), { profileName: 'stale' })
  await mkdir(join(stateRoot, record.id), { recursive: true })
  await writeFile(join(stateRoot, record.id, '.runtime.lock'), JSON.stringify({ ownerPid: 999999999, runtimeId: record.id }))
  try {
    await manager.start(record.id, 'profile.fixture.stale')
    await waitFor(() => manager.health(record.id).status === 'running')
  } finally {
    await manager.stop(record.id)
  }
})

test('does not let an old close callback remove a new Runtime lock', async () => {
  const { stateRoot, executable } = await createTestEnvironment()
  const manager = createManager(stateRoot, executable)
  const record = runtime('runtime.fixture.restart', 'official-dsh', 'profile.fixture.restart')
  manager.registerRuntime(record)
  manager.registerProfile(profile('profile.fixture.restart', record.id), { profileName: 'restart' })
  try {
    await manager.start(record.id, 'profile.fixture.restart')
    await waitFor(() => manager.health(record.id).status === 'running')
    await manager.stop(record.id)
    await manager.start(record.id, 'profile.fixture.restart')
    await waitFor(() => manager.health(record.id).status === 'running')
    await stat(join(stateRoot, record.id, '.runtime.lock'))
  } finally {
    await manager.stop(record.id)
  }
})
