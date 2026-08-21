import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))

function evaluateCommonJs(source, resolveRequire) {
  const module = { exports: {} }
  vm.runInNewContext(`(function (require, module, exports) {\n${source}\n})(require, module, module.exports)`, {
    require: resolveRequire,
    module,
    console: { warn() {} },
  })
  return module.exports
}

function createReactStub() {
  class Component {
    constructor(props) {
      this.props = props
      this.state = {}
    }
  }
  return {
    Component,
    createElement(type, props, ...children) {
      return { type, props: { ...(props ?? {}), children } }
    },
  }
}

test('Scenario Catalog registration unloads cleanly and keeps render failures local', async () => {
  const react = createReactStub()
  const helperSource = await readFile(`${root}/packages/shared/panel-helpers.cjs`, 'utf8')
  const helpers = evaluateCommonJs(helperSource, (request) => {
    if (request === 'react') return react
    throw new Error(`unexpected helper dependency: ${request}`)
  })
  const scenarioSource = await readFile(`${root}/packages/scenario-catalog/src/client.cjs`, 'utf8')
  const scenarioCatalog = evaluateCommonJs(scenarioSource, (request) => {
    if (request === 'react') return react
    if (request === '../../shared/panel-helpers.cjs') return helpers
    throw new Error(`unexpected scenario dependency: ${request}`)
  })

  const events = []
  const registrations = []
  let effectDisposer
  const ctx = {
    effect(effect, label) {
      events.push(['effect', label])
      effectDisposer = effect()
    },
    slots: {
      inject(slot, factory) {
        events.push(['inject', slot])
        factory()
        return async () => events.push(['dispose-slot', slot])
      },
      register(specification, panel) {
        registrations.push({ specification, panel })
      },
    },
  }

  await scenarioCatalog.apply(ctx)
  assert.deepEqual(Array.from(scenarioCatalog.inject), ['slots', 'remote'])
  assert.equal(registrations[0].specification.id, 'dsh-control-plane-scenario-catalog')
  assert.equal(registrations[0].specification.order, 70)
  const rendered = registrations[0].panel({ load: async () => [] })
  assert.equal(rendered.type, helpers.PanelErrorBoundary)
  assert.equal(rendered.props.children[0].type, helpers.DataPanel)

  await effectDisposer()
  assert.deepEqual(events, [
    ['effect', 'dsh-control-plane: scenario catalog registration'],
    ['inject', 'settings.plugins.tab'],
    ['dispose-slot', 'settings.plugins.tab'],
  ])

  const boundary = new helpers.PanelErrorBoundary({ children: { type: 'scenario-panel' } })
  boundary.state = helpers.PanelErrorBoundary.getDerivedStateFromError(new Error('synthetic render failure'))
  assert.equal(boundary.render().props.role, 'alert')
  boundary.state = { failed: false }
  assert.equal(boundary.render().type, 'scenario-panel')
})
