import assert from 'node:assert/strict'
import test from 'node:test'

import {
  forbiddenFileName,
  scanPublicText,
} from '../scripts/public-safe-core-rules.mjs'

test('public boundary rules reject local configuration and credential-shaped values', () => {
  assert.equal(forbiddenFileName('agentworkos.local.toml'), true)
  assert.equal(forbiddenFileName('agentworkos.local.mac.toml'), true)
  assert.equal(forbiddenFileName('agentworkos.local.toml.bak'), true)
  assert.equal(forbiddenFileName('agentworkos.local.toml.example'), false)
  assert.equal(forbiddenFileName('.env'), true)
  assert.equal(forbiddenFileName('.env.example'), false)
  assert.equal(forbiddenFileName('README.md'), false)

  const privatePath = ['/Users', 'fixture', 'public', 'notes'].join('/')
  const credential = ['sk-', 'x'.repeat(20)].join('')
  const violations = scanPublicText(`${privatePath}\n${credential}`)
  assert.equal(violations.length, 2)
})
