import assert from 'node:assert/strict'
import test from 'node:test'

import {
  SCENARIO_ADAPTER_IDS,
  createBrandOsAdapter,
  createDeveloperWorkspaceAdapter,
  createGenericProjectAdapter,
  createInterviewLearningAdapter,
} from '../src/scenarios/index.mjs'

test('the four built-in scenario adapters share one replaceable read-only protocol', () => {
  const adapters = [
    createGenericProjectAdapter(),
    createDeveloperWorkspaceAdapter(),
    createBrandOsAdapter(),
    createInterviewLearningAdapter(),
  ]
  assert.deepEqual(adapters.map((adapter) => adapter.id), SCENARIO_ADAPTER_IDS)
  for (const adapter of adapters) {
    const scenario = adapter.describe()
    const projection = adapter.getProjection()
    assert.equal(projection.scenarioId, scenario.id)
    assert.equal(projection.adapterId, adapter.id)
    assert.equal(adapter.getPlan().id, scenario.planId)
    assert.equal(adapter.getSession().planIds.includes(scenario.planId), true)
    assert.equal(adapter.listTopics().length, scenario.topics.length)
    assert.deepEqual(adapter.getQuestionSet().topicIds, scenario.topics.map((topic) => topic.id))
    assert.equal('sync' in adapter, false)
    assert.equal('upload' in adapter, false)
    assert.equal('start' in adapter, false)
  }
})

test('Interview Learning adapter keeps source provenance and only public topic summaries', () => {
  const adapter = createInterviewLearningAdapter()
  const scenario = adapter.describe()
  const questionSet = adapter.getQuestionSet()
  assert.equal(scenario.source.repositoryUrl, 'https://github.com/Harzva/Agent-Job-Interview')
  assert.equal(scenario.source.commit, 'c073c8e0c026d5e38064136062641d86f244012e')
  assert.equal(scenario.source.license, 'unknown')
  assert.equal(scenario.topics.length, 14)
  assert.equal(questionSet.total, 647)
  assert.equal(questionSet.answered, 0)
  for (const topic of adapter.listTopics()) {
    assert.equal(Object.hasOwn(topic, 'question'), false)
    assert.equal(Object.hasOwn(topic, 'answer'), false)
    assert.equal(Object.hasOwn(topic, 'html'), false)
  }
})

test('scenario progress is projected from bounded synthetic metadata', () => {
  const adapter = createInterviewLearningAdapter({
    progress: {
      'demand-validation': { answeredCount: 10, progress: 20, status: 'in-progress' },
    },
  })
  const topic = adapter.listTopics().find((item) => item.id === 'demand-validation')
  assert.deepEqual(topic, {
    id: 'demand-validation',
    title: '产出路径与需求验证',
    questionCount: 50,
    answeredCount: 10,
    progress: 20,
    status: 'in-progress',
  })
  assert.equal(adapter.getQuestionSet().answered, 10)
})
