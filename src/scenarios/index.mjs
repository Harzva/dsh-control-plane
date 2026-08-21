import { assertValidContract } from '../contracts/index.mjs'

export const SCENARIO_ADAPTER_IDS = Object.freeze([
  'generic-project',
  'developer-workspace',
  'brandos',
  'interview-learning',
])

const SYNTHETIC_COMMIT = '0000000000000000000000000000000000000000'
const EMPTY_HASH = `sha256:${'0'.repeat(64)}`

const INTERVIEW_SOURCE = Object.freeze({
  sourceType: 'repository',
  repositoryUrl: 'https://github.com/Harzva/Agent-Job-Interview',
  commit: 'c073c8e0c026d5e38064136062641d86f244012e',
  license: 'unknown',
})

const INTERVIEW_TOPICS = Object.freeze([
  ['demand-validation', '产出路径与需求验证', 50],
  ['metrics', '指标体系与数据驱动', 50],
  ['evaluation', '评估体系四阶段', 47],
  ['fault-tolerance', '容错兜底链路', 48],
  ['memory', 'Memory 分层设计', 47],
  ['multi-agent', 'Multi-Agent 架构', 50],
  ['state-management', '状态管理', 50],
  ['ops-deployment', '运维部署', 50],
  ['cost-optimization', '成本优化', 50],
  ['security', '安全合规', 45],
  ['tool-ops', '工具运维', 39],
  ['prompt-ops', 'Prompt 运维', 45],
  ['data-flywheel', '数据飞轮', 35],
  ['hitl', 'HITL（人机协同）', 41],
])

function clone(value) {
  return structuredClone(value)
}

function fixtureSource(adapterId) {
  return {
    sourceType: 'fixture',
    sourceRef: `fixture://scenarios/${adapterId}`,
    commit: SYNTHETIC_COMMIT,
    release: 'fixture',
    license: 'unknown',
  }
}

function makeTopics(definitions, progress = {}) {
  return definitions.map(([id, title, questionCount]) => {
    const answeredCount = progress[id]?.answeredCount ?? 0
    const percentage = questionCount === 0 ? 0 : Math.floor((answeredCount / questionCount) * 100)
    return {
      id,
      title,
      questionCount,
      answeredCount,
      progress: Math.max(0, Math.min(100, progress[id]?.progress ?? percentage)),
      status: progress[id]?.status ?? (answeredCount === 0 ? 'todo' : answeredCount >= questionCount ? 'completed' : 'in-progress'),
    }
  })
}

function makeSnapshot({ adapterId, title, source, topicDefinitions, progress = {}, mode = 'practice' }) {
  const topics = makeTopics(topicDefinitions, progress)
  const planId = `plan.scenario.${adapterId}`
  const sessionId = `session.scenario.${adapterId}`
  const artifactId = `artifact.scenario.${adapterId}.guide`
  const knowledgeReferenceId = `knowledge.scenario.${adapterId}.source`
  const total = topics.reduce((sum, topic) => sum + topic.questionCount, 0)
  const answered = topics.reduce((sum, topic) => sum + topic.answeredCount, 0)
  const plan = {
    kind: 'plan',
    schemaVersion: '1.0',
    id: planId,
    title: `${title} plan`,
    status: answered === total && total > 0 ? 'completed' : 'active',
    items: topics.map((topic) => ({
      id: `item.${adapterId}.${topic.id}`,
      title: topic.title,
      status: topic.status === 'completed' ? 'done' : topic.status === 'in-progress' ? 'in-progress' : 'todo',
    })),
    sessionIds: [sessionId],
    artifactIds: [artifactId],
    knowledgeReferenceIds: [knowledgeReferenceId],
  }
  const artifact = {
    kind: 'artifact',
    schemaVersion: '1.0',
    id: artifactId,
    title: `${title} public metadata guide`,
    artifactType: 'markdown',
    visibility: 'public',
    ref: `fixture://scenarios/${adapterId}/guide`,
    contentHash: EMPTY_HASH,
    planIds: [planId],
    knowledgeReferenceIds: [knowledgeReferenceId],
  }
  const knowledgeReference = {
    kind: 'knowledge-reference',
    schemaVersion: '1.0',
    id: knowledgeReferenceId,
    title: `${title} source metadata`,
    provider: source.sourceType === 'repository' ? 'repository' : 'manual',
    visibility: 'public',
    ref: `opaque://scenarios/${adapterId}/source`,
    contentHash: EMPTY_HASH,
    planIds: [planId],
    artifactIds: [artifactId],
  }
  const session = {
    kind: 'session',
    schemaVersion: '1.0',
    id: sessionId,
    title: `${title} synthetic session`,
    runtimeId: 'runtime.fixture.official',
    profileId: 'profile.fixture.web',
    presetId: 'preset.fixture.standard',
    status: 'created',
    createdAt: '2026-08-21T00:00:00Z',
    updatedAt: '2026-08-21T00:00:00Z',
    planIds: [planId],
    knowledgeReferenceIds: [knowledgeReferenceId],
  }
  const scenario = {
    kind: 'scenario',
    schemaVersion: '1.0',
    id: `scenario.${adapterId}`,
    title,
    adapterId,
    status: 'active',
    source: clone(source),
    planId,
    sessionIds: [sessionId],
    artifactIds: [artifactId],
    knowledgeReferenceIds: [knowledgeReferenceId],
    topics,
    questionSet: {
      total,
      answered,
      mode,
      topicIds: topics.map((topic) => topic.id),
    },
  }
  return { scenario, plan, session, artifacts: [artifact], knowledgeReferences: [knowledgeReference] }
}

function assertLinkedIds(scenario, snapshot) {
  if (!Array.isArray(snapshot.artifacts) || !Array.isArray(snapshot.knowledgeReferences)) {
    throw new TypeError('scenario snapshot artifacts and knowledgeReferences must be arrays')
  }
  if (snapshot.plan.id !== scenario.planId) throw new TypeError('scenario planId must match the snapshot plan')
  const sessionIds = new Set([snapshot.session.id])
  if (scenario.sessionIds?.some((id) => !sessionIds.has(id))) throw new TypeError('scenario sessionIds must resolve in the snapshot')
  const artifactIds = new Set(snapshot.artifacts.map((artifact) => artifact.id))
  if (scenario.artifactIds?.some((id) => !artifactIds.has(id))) throw new TypeError('scenario artifactIds must resolve in the snapshot')
  const referenceIds = new Set(snapshot.knowledgeReferences.map((reference) => reference.id))
  if (scenario.knowledgeReferenceIds?.some((id) => !referenceIds.has(id))) throw new TypeError('scenario knowledgeReferenceIds must resolve in the snapshot')
  const topicIds = scenario.topics.map((topic) => topic.id)
  if (topicIds.length !== scenario.questionSet.topicIds.length || topicIds.some((id, index) => id !== scenario.questionSet.topicIds[index])) {
    throw new TypeError('scenario questionSet.topicIds must match topics in order')
  }
  const total = scenario.topics.reduce((sum, topic) => sum + topic.questionCount, 0)
  const answered = scenario.topics.reduce((sum, topic) => sum + topic.answeredCount, 0)
  if (total !== scenario.questionSet.total || answered !== scenario.questionSet.answered) {
    throw new TypeError('scenario questionSet counts must match topic summaries')
  }
}

/**
 * Create a read-only scenario adapter from already materialized public
 * metadata. This interface never discovers files, fetches URLs, executes
 * commands, uploads content, or mutates a Session.
 */
export function createScenarioAdapter({ adapterId, snapshot } = {}) {
  if (typeof adapterId !== 'string' || !/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(adapterId)) {
    throw new TypeError('adapterId must be a lowercase public identifier')
  }
  if (snapshot === null || typeof snapshot !== 'object') throw new TypeError('snapshot must be a public metadata object')
  assertValidContract(snapshot.scenario, 'scenario')
  assertValidContract(snapshot.plan, 'plan')
  assertValidContract(snapshot.session, 'session')
  for (const artifact of snapshot.artifacts ?? []) assertValidContract(artifact, 'artifact')
  for (const reference of snapshot.knowledgeReferences ?? []) assertValidContract(reference, 'knowledge-reference')
  if (snapshot.scenario.adapterId !== adapterId) throw new TypeError('adapterId must match scenario.adapterId')
  assertLinkedIds(snapshot.scenario, snapshot)
  const immutable = clone(snapshot)
  return Object.freeze({
    id: adapterId,
    describe() { return clone(immutable.scenario) },
    getPlan() { return clone(immutable.plan) },
    getSession() { return clone(immutable.session) },
    listTopics() { return clone(immutable.scenario.topics) },
    getQuestionSet() { return clone(immutable.scenario.questionSet) },
    listArtifacts() { return clone(immutable.artifacts ?? []) },
    listKnowledgeReferences() { return clone(immutable.knowledgeReferences ?? []) },
    getProjection() {
      const scenario = immutable.scenario
      return {
        scenarioId: scenario.id,
        adapterId: scenario.adapterId,
        title: scenario.title,
        status: scenario.status,
        source: clone(scenario.source),
        planId: scenario.planId,
        sessionIds: [...(scenario.sessionIds ?? [])],
        artifactIds: [...(scenario.artifactIds ?? [])],
        knowledgeReferenceIds: [...(scenario.knowledgeReferenceIds ?? [])],
        topics: clone(scenario.topics),
        questionSet: clone(scenario.questionSet),
      }
    },
  })
}

export function createGenericProjectAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: 'generic-project',
    snapshot: makeSnapshot({
      adapterId: 'generic-project',
      title: 'Generic Project',
      source: options.source ?? fixtureSource('generic-project'),
      topicDefinitions: [
        ['scope', 'Scope and outcomes', 12],
        ['delivery', 'Delivery milestones', 12],
        ['review', 'Review and learning', 12],
      ],
      progress: options.progress,
      mode: options.mode ?? 'mixed',
    }),
  })
}

export function createDeveloperWorkspaceAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: 'developer-workspace',
    snapshot: makeSnapshot({
      adapterId: 'developer-workspace',
      title: 'Developer Workspace',
      source: options.source ?? fixtureSource('developer-workspace'),
      topicDefinitions: [
        ['repository', 'Repository orientation', 10],
        ['implementation', 'Implementation loop', 16],
        ['verification', 'Verification and recovery', 14],
      ],
      progress: options.progress,
      mode: options.mode ?? 'mixed',
    }),
  })
}

export function createBrandOsAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: 'brandos',
    snapshot: makeSnapshot({
      adapterId: 'brandos',
      title: 'BrandOS',
      source: options.source ?? fixtureSource('brandos'),
      topicDefinitions: [
        ['positioning', 'Positioning and audience', 15],
        ['content', 'Content operations', 18],
        ['measurement', 'Measurement and iteration', 15],
      ],
      progress: options.progress,
      mode: options.mode ?? 'mixed',
    }),
  })
}

export function createInterviewLearningAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: 'interview-learning',
    snapshot: makeSnapshot({
      adapterId: 'interview-learning',
      title: 'Agent Interview Learning',
      source: options.source ?? INTERVIEW_SOURCE,
      topicDefinitions: options.topicDefinitions ?? INTERVIEW_TOPICS,
      progress: options.progress,
      mode: options.mode ?? 'practice',
    }),
  })
}
