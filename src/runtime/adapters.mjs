import { spawn } from 'node:child_process'
import { isAbsolute } from 'node:path'

import { assertValidContract } from '../contracts/index.mjs'

export const ALLOWLISTED_ADAPTER_IDS = Object.freeze([
  'official-dsh',
  'zhitro-dsh',
  'harvis-dev-dsh',
])

const PROFILE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9._-]{0,119}$/
const MAX_OUTPUT_BYTES = 4096
const ALLOWLISTED_ADAPTERS = new WeakSet()

function assertLocalExecutable(executable) {
  if (typeof executable !== 'string' || !isAbsolute(executable)) {
    throw new TypeError('adapter executable must be an absolute local path from ignored machine configuration')
  }
}

function assertProfileName(profileName) {
  if (typeof profileName !== 'string' || !PROFILE_NAME_PATTERN.test(profileName)) {
    throw new TypeError('adapter profileName must be a bounded DSH profile identifier')
  }
}

function assertIsolatedHome(isolatedHome) {
  if (typeof isolatedHome !== 'string' || !isAbsolute(isolatedHome)) {
    throw new TypeError('isolatedHome must be an absolute local directory owned by RuntimeManager')
  }
}

function appendOutput(current, chunk) {
  const next = current + String(chunk)
  return next.length > MAX_OUTPUT_BYTES ? next.slice(-MAX_OUTPUT_BYTES) : next
}

export function sanitizeRuntimeText(value) {
  return String(value ?? '')
    .replace(/\/Users\/[^\s]+/g, '<private-path>')
    .replace(/\/Volumes\/[^\s]+/g, '<private-path>')
    .replace(/\/private\/[^\s]+/g, '<private-path>')
    .replace(/\/home\/[^\s]+/g, '<private-path>')
    .replace(/(?:^|[^A-Za-z0-9])(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{12,}/g, '<credential>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240)
}

function validateInvocationInputs(action, profileName, isolatedHome) {
  if (!['inspect', 'start'].includes(action)) throw new Error(`unsupported adapter action: ${action}`)
  assertProfileName(profileName)
  assertIsolatedHome(isolatedHome)
  const args = action === 'inspect'
    ? ['--profile', profileName, '--dump-config']
    : ['--profile', profileName]
  return args
}

// The public adapter descriptor contains only the fixed argument shape. The
// executable, cwd, and inherited environment stay inside the spawn path so a
// caller cannot accidentally serialize machine configuration or credentials.
function makeInvocation(adapterId, action, profileName, isolatedHome) {
  const args = validateInvocationInputs(action, profileName, isolatedHome)
  return Object.freeze({
    adapterId,
    args: Object.freeze(args),
    shell: false,
  })
}

function makeSpawnInvocation(adapterId, executable, cwd, action, profileName, isolatedHome) {
  const args = validateInvocationInputs(action, profileName, isolatedHome)
  return Object.freeze({
    adapterId,
    executable,
    args: Object.freeze(args),
    cwd,
    env: Object.freeze({ ...process.env, DSH_HOME: isolatedHome }),
    shell: false,
  })
}

function createProcessHandle(child) {
  let stdout = ''
  let stderr = ''
  let closeResult
  let resolveClosed
  const closed = new Promise((resolve) => { resolveClosed = resolve })
  const capture = (stream, target) => {
    if (stream !== undefined && stream !== null) {
      stream.on('data', (chunk) => {
        if (target === 'stdout') stdout = appendOutput(stdout, chunk)
        else stderr = appendOutput(stderr, chunk)
      })
    }
  }
  capture(child.stdout, 'stdout')
  capture(child.stderr, 'stderr')
  child.once('close', (code, signal) => {
    closeResult = { code, signal }
    resolveClosed(closeResult)
  })
  return Object.freeze({
    process: child,
    closed,
    getOutput() {
      return { stdout, stderr }
    },
    getCloseResult() {
      return closeResult
    },
  })
}

function resultFromClose(handle, context) {
  const close = handle.getCloseResult() ?? { code: null, signal: 'unknown' }
  const output = handle.getOutput()
  if (close.code === 0) {
    return {
      ok: true,
      status: 'ready',
      outputBytes: output.stdout.length + output.stderr.length,
      summary: `${context} completed successfully`,
    }
  }
  const detail = sanitizeRuntimeText(output.stderr || output.stdout)
  return {
    ok: false,
    status: 'error',
    errorCode: close.signal ? 'terminated-by-signal' : 'nonzero-exit',
    outputBytes: output.stdout.length + output.stderr.length,
    summary: detail ? `${context} failed: ${detail}` : `${context} failed`,
  }
}

function spawnWithOptions(spawnImpl, invocation) {
  return spawnImpl(invocation.executable, invocation.args, {
    cwd: invocation.cwd,
    env: invocation.env,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function createAllowlistedAdapter(adapterId, { executable, cwd = process.cwd(), spawnImpl = spawn } = {}) {
  if (!ALLOWLISTED_ADAPTER_IDS.includes(adapterId)) throw new Error(`adapter is not allowlisted: ${adapterId}`)
  assertLocalExecutable(executable)
  if (typeof cwd !== 'string' || !isAbsolute(cwd)) throw new TypeError('adapter cwd must be an absolute local path')
  if (typeof spawnImpl !== 'function') throw new TypeError('adapter spawnImpl must be a function')

  const adapter = {
    id: adapterId,
    createInvocation(action, { profileName, isolatedHome }) {
      return makeInvocation(adapterId, action, profileName, isolatedHome)
    },
    async inspect({ profileName, isolatedHome }) {
      const invocation = makeSpawnInvocation(adapterId, executable, cwd, 'inspect', profileName, isolatedHome)
      let child
      try {
        child = spawnWithOptions(spawnImpl, invocation)
      } catch (error) {
        return { ok: false, status: 'error', errorCode: 'spawn-error', summary: sanitizeRuntimeText(error.message) }
      }
      const handle = createProcessHandle(child)
      let spawnError
      child.once('error', (error) => { spawnError = error })
      await handle.closed
      if (spawnError !== undefined) {
        return { ok: false, status: 'error', errorCode: 'spawn-error', summary: sanitizeRuntimeText(spawnError.message) }
      }
      return resultFromClose(handle, 'profile inspection')
    },
    async start({ profileName, isolatedHome }) {
      const invocation = makeSpawnInvocation(adapterId, executable, cwd, 'start', profileName, isolatedHome)
      let child
      try {
        child = spawnWithOptions(spawnImpl, invocation)
      } catch (error) {
        const wrapped = new Error(sanitizeRuntimeText(error.message))
        wrapped.code = 'spawn-error'
        throw wrapped
      }
      const handle = createProcessHandle(child)
      await new Promise((resolve, reject) => {
        let settled = false
        child.once('spawn', () => {
          settled = true
          resolve()
        })
        child.once('error', (error) => {
          if (settled) return
          settled = true
          const wrapped = new Error(sanitizeRuntimeText(error.message))
          wrapped.code = 'spawn-error'
          reject(wrapped)
        })
      })
      return handle
    },
    health({ handle }) {
      const child = handle?.process
      if (child === undefined || child.exitCode !== null || child.signalCode !== null) {
        return { status: 'stopped' }
      }
      return { status: 'running' }
    },
    async stop({ handle, timeoutMs = 1500 }) {
      const child = handle?.process
      if (child === undefined || child.exitCode !== null || child.signalCode !== null) return { status: 'stopped', forced: false }
      let forced = false
      try {
        child.kill('SIGTERM')
      } catch (error) {
        if (error.code !== 'ESRCH') throw error
      }
      let closed = await Promise.race([
        handle.closed.then(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs)),
      ])
      if (!closed) {
        forced = true
        try {
          child.kill('SIGKILL')
        } catch (error) {
          if (error.code !== 'ESRCH') throw error
        }
        closed = await Promise.race([
          handle.closed.then(() => true),
          new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs)),
        ])
      }
      return { status: closed ? 'stopped' : 'error', forced }
    },
  }
  ALLOWLISTED_ADAPTERS.add(adapter)
  return Object.freeze(adapter)
}

export function createOfficialDshAdapter(options) {
  return createAllowlistedAdapter('official-dsh', options)
}

export function createZhitroDshAdapter(options) {
  return createAllowlistedAdapter('zhitro-dsh', options)
}

export function createHarvisDevDshAdapter(options) {
  return createAllowlistedAdapter('harvis-dev-dsh', options)
}

export function assertAllowlistedAdapter(adapter) {
  if (adapter === null || typeof adapter !== 'object' || !ALLOWLISTED_ADAPTERS.has(adapter) || !ALLOWLISTED_ADAPTER_IDS.includes(adapter.id)) {
    throw new TypeError('RuntimeManager accepts only an allowlisted DSH adapter')
  }
  for (const method of ['createInvocation', 'inspect', 'start', 'health', 'stop']) {
    if (typeof adapter[method] !== 'function') throw new TypeError(`allowlisted adapter is missing ${method}`)
  }
  return adapter
}
