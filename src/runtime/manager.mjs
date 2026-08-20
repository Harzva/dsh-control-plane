import { mkdir, open, readFile, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { isAbsolute, join } from 'node:path'

import { assertValidContract } from '../contracts/index.mjs'
import { assertAllowlistedAdapter, sanitizeRuntimeText } from './adapters.mjs'

const PROFILE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9._-]{0,119}$/

export class RuntimeManagerError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'RuntimeManagerError'
    this.code = code
  }
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

function publicRuntime(entry) {
  return { ...entry.runtime }
}

function publicProfile(entry) {
  return { ...entry.profile }
}

function assertStateRoot(stateRoot) {
  if (typeof stateRoot !== 'string' || !isAbsolute(stateRoot)) {
    throw new TypeError('RuntimeManager stateRoot must be an absolute ignored local directory')
  }
}

function assertProfileName(profileName) {
  if (typeof profileName !== 'string' || !PROFILE_NAME_PATTERN.test(profileName)) {
    throw new TypeError('profileName must be a bounded local DSH profile identifier')
  }
}

export class RuntimeManager {
  #stateRoot
  #adapters
  #entries = new Map()
  #stopTimeoutMs

  constructor({ stateRoot, adapters = [], stopTimeoutMs = 1500 } = {}) {
    assertStateRoot(stateRoot)
    if (!Number.isInteger(stopTimeoutMs) || stopTimeoutMs < 50 || stopTimeoutMs > 30_000) {
      throw new TypeError('stopTimeoutMs must be between 50 and 30000 milliseconds')
    }
    this.#stateRoot = stateRoot
    this.#stopTimeoutMs = stopTimeoutMs
    this.#adapters = new Map()
    for (const adapter of adapters) {
      assertAllowlistedAdapter(adapter)
      if (this.#adapters.has(adapter.id)) throw new TypeError(`duplicate adapter: ${adapter.id}`)
      this.#adapters.set(adapter.id, adapter)
    }
  }

  registerRuntime(runtime, { adapter } = {}) {
    assertValidContract(runtime, 'runtime')
    if (this.#entries.has(runtime.id)) throw new RuntimeManagerError('duplicate-runtime', `runtime already registered: ${runtime.id}`)
    const selectedAdapter = adapter ?? this.#adapters.get(runtime.adapterId)
    assertAllowlistedAdapter(selectedAdapter)
    if (selectedAdapter.id !== runtime.adapterId) {
      throw new RuntimeManagerError('adapter-mismatch', 'runtime adapterId does not match the allowlisted adapter')
    }
    this.#entries.set(runtime.id, {
      runtime: { ...runtime, status: 'registered' },
      adapter: selectedAdapter,
      profiles: new Map(),
      handle: null,
      lockPath: null,
      isolatedHome: null,
      stopRequested: false,
      lastError: null,
      lockToken: null,
    })
    return this.getRuntime(runtime.id)
  }

  registerProfile(profile, { profileName } = {}) {
    assertValidContract(profile, 'profile')
    const entry = this.#entry(profile.runtimeId)
    if (entry.profiles.has(profile.id)) throw new RuntimeManagerError('duplicate-profile', `profile already registered: ${profile.id}`)
    if (Array.isArray(entry.runtime.profileIds) && !entry.runtime.profileIds.includes(profile.id)) {
      throw new RuntimeManagerError('profile-not-linked', 'profile is not listed by its runtime')
    }
    assertProfileName(profileName)
    entry.profiles.set(profile.id, { profile: { ...profile }, profileName })
    return publicProfile(entry.profiles.get(profile.id))
  }

  getRuntime(runtimeId) {
    return publicRuntime(this.#entry(runtimeId))
  }

  listRuntimes() {
    return [...this.#entries.values()].map(publicRuntime)
  }

  getProfile(runtimeId, profileId) {
    return publicProfile(this.#profileEntry(runtimeId, profileId))
  }

  listProfiles(runtimeId) {
    const entry = this.#entry(runtimeId)
    return [...entry.profiles.values()].map(publicProfile)
  }

  async inspectProfile(runtimeId, profileId) {
    const entry = this.#entry(runtimeId)
    const profileEntry = this.#profileEntry(runtimeId, profileId)
    const isolatedHome = await this.#ensureIsolatedHome(runtimeId)
    try {
      const result = await entry.adapter.inspect({
        runtime: publicRuntime(entry),
        profile: publicProfile(profileEntry),
        profileName: profileEntry.profileName,
        isolatedHome,
      })
      return {
        runtimeId,
        profileId,
        ok: result.ok === true,
        status: result.status,
        errorCode: result.errorCode,
        summary: sanitizeRuntimeText(result.summary),
      }
    } catch (error) {
      return {
        runtimeId,
        profileId,
        ok: false,
        status: 'error',
        errorCode: error.code ?? 'inspect-error',
        summary: sanitizeRuntimeText(error.message),
      }
    }
  }

  async start(runtimeId, profileId) {
    const entry = this.#entry(runtimeId)
    const profileEntry = this.#profileEntry(runtimeId, profileId)
    if (entry.handle !== null) throw new RuntimeManagerError('already-running', `runtime is already running: ${runtimeId}`)
    const isolatedHome = await this.#ensureIsolatedHome(runtimeId)
    const lockPath = join(this.#stateRoot, runtimeId, '.runtime.lock')
    const lockToken = randomUUID()
    await this.#acquireLock(lockPath, runtimeId, profileId, lockToken)
    entry.lockPath = lockPath
    entry.lockToken = lockToken
    entry.isolatedHome = isolatedHome
    entry.stopRequested = false
    entry.runtime = { ...entry.runtime, status: 'starting' }
    try {
      const handle = await entry.adapter.start({
        runtime: publicRuntime(entry),
        profile: publicProfile(profileEntry),
        profileName: profileEntry.profileName,
        isolatedHome,
      })
      entry.handle = handle
      entry.runtime = { ...entry.runtime, status: 'running' }
      void handle.closed.then(({ code, signal }) => this.#finalize(entry, handle, code, signal))
      return this.getRuntime(runtimeId)
    } catch (error) {
      entry.runtime = { ...entry.runtime, status: 'error' }
      entry.lastError = { errorCode: error.code ?? 'start-error', summary: sanitizeRuntimeText(error.message) }
      entry.lockPath = null
      entry.lockToken = null
      await this.#releaseLock(lockPath, lockToken)
      throw new RuntimeManagerError(entry.lastError.errorCode, entry.lastError.summary)
    }
  }

  health(runtimeId) {
    const entry = this.#entry(runtimeId)
    if (entry.handle === null) {
      return {
        runtimeId,
        status: entry.runtime.status,
        errorCode: entry.lastError?.errorCode,
        summary: entry.lastError?.summary,
      }
    }
    const adapterHealth = entry.adapter.health({ handle: entry.handle })
    return {
      runtimeId,
      status: adapterHealth.status,
      errorCode: entry.lastError?.errorCode,
      summary: entry.lastError?.summary,
    }
  }

  async stop(runtimeId) {
    const entry = this.#entry(runtimeId)
    if (entry.handle === null) {
      await this.#releaseLock(entry.lockPath, entry.lockToken)
      entry.lockPath = null
      entry.lockToken = null
      if (entry.runtime.status !== 'error') entry.runtime = { ...entry.runtime, status: 'stopped' }
      return this.health(runtimeId)
    }
    const handle = entry.handle
    entry.stopRequested = true
    entry.runtime = { ...entry.runtime, status: 'stopping' }
    try {
      const result = await entry.adapter.stop({ handle, timeoutMs: this.#stopTimeoutMs })
      if (result.status === 'stopped') {
        entry.runtime = { ...entry.runtime, status: 'stopped' }
        entry.lastError = null
      } else {
        entry.runtime = { ...entry.runtime, status: 'error' }
        entry.lastError = { errorCode: 'stop-timeout', summary: 'runtime did not stop within the bounded timeout' }
      }
      return this.health(runtimeId)
    } finally {
      entry.stopRequested = false
      entry.handle = null
      await this.#releaseLock(entry.lockPath, entry.lockToken)
      entry.lockPath = null
      entry.lockToken = null
    }
  }

  async stopAll() {
    const results = await Promise.all([...this.#entries.keys()].map(async (runtimeId) => {
      try {
        return await this.stop(runtimeId)
      } catch (error) {
        return { runtimeId, status: 'error', errorCode: error.code ?? 'stop-error', summary: sanitizeRuntimeText(error.message) }
      }
    }))
    return results
  }

  #entry(runtimeId) {
    const entry = this.#entries.get(runtimeId)
    if (entry === undefined) throw new RuntimeManagerError('unknown-runtime', `unknown runtime: ${runtimeId}`)
    return entry
  }

  #profileEntry(runtimeId, profileId) {
    const entry = this.#entry(runtimeId)
    const profileEntry = entry.profiles.get(profileId)
    if (profileEntry === undefined) throw new RuntimeManagerError('unknown-profile', `unknown profile: ${profileId}`)
    return profileEntry
  }

  async #ensureIsolatedHome(runtimeId) {
    const runtimeDir = join(this.#stateRoot, runtimeId)
    const isolatedHome = join(runtimeDir, 'dsh-home')
    await mkdir(isolatedHome, { recursive: true })
    return isolatedHome
  }

  async #acquireLock(lockPath, runtimeId, profileId, lockToken) {
    await mkdir(join(this.#stateRoot, runtimeId), { recursive: true })
    try {
      const lock = await open(lockPath, 'wx')
      await lock.writeFile(JSON.stringify({ ownerPid: process.pid, runtimeId, profileId, lockToken }))
      await lock.close()
      return
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      let lockData
      try {
        lockData = JSON.parse(await readFile(lockPath, 'utf8'))
      } catch {
        lockData = null
      }
      if (isProcessAlive(lockData?.ownerPid)) {
        throw new RuntimeManagerError('already-running', `runtime lock is active: ${runtimeId}`)
      }
      await this.#releaseLock(lockPath)
      const retry = await open(lockPath, 'wx')
      await retry.writeFile(JSON.stringify({ ownerPid: process.pid, runtimeId, profileId, lockToken }))
      await retry.close()
    }
  }

  async #releaseLock(lockPath, lockToken) {
    if (lockPath === null) return
    if (lockToken !== undefined && lockToken !== null) {
      let lockData
      try {
        lockData = JSON.parse(await readFile(lockPath, 'utf8'))
      } catch (error) {
        if (error.code === 'ENOENT') return
        throw error
      }
      if (lockData?.lockToken !== lockToken) return
    }
    try {
      await unlink(lockPath)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }

  async #finalize(entry, handle, code, signal) {
    if (entry.handle !== handle) return
    const wasStopRequested = entry.stopRequested
    const lockPath = entry.lockPath
    const lockToken = entry.lockToken
    entry.handle = null
    await this.#releaseLock(lockPath, lockToken)
    if (entry.handle !== null || (entry.lockToken !== null && entry.lockToken !== lockToken)) return
    entry.lockPath = null
    entry.lockToken = null
    if (wasStopRequested) {
      entry.runtime = { ...entry.runtime, status: 'stopped' }
      entry.lastError = null
      return
    }
    if (code === 0) {
      entry.runtime = { ...entry.runtime, status: 'stopped' }
      entry.lastError = null
    } else {
      entry.runtime = { ...entry.runtime, status: 'error' }
      entry.lastError = {
        errorCode: signal ? 'terminated-by-signal' : 'nonzero-exit',
        summary: signal ? `runtime exited with ${signal}` : 'runtime exited with a non-zero status',
      }
    }
  }
}
