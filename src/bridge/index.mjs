import { assertValidContract } from '../contracts/index.mjs'

export const KNOWLEDGE_PROVIDER_IDS = Object.freeze([
  'manual',
  'file',
  'repository',
  'url',
  'plugin',
])

export class ReferenceBridgeError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ReferenceBridgeError'
    this.code = code
  }
}

function clone(value) {
  return structuredClone(value)
}

function listOrEmpty(value, field) {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new ReferenceBridgeError('invalid-list', `${field} must be an array`)
  return value
}

function normalizeList(value, kind, field) {
  const items = listOrEmpty(value, field)
  const ids = new Set()
  for (const item of items) {
    assertValidContract(item, kind)
    if (ids.has(item.id)) throw new ReferenceBridgeError('duplicate-id', `${field} contains duplicate id: ${item.id}`)
    ids.add(item.id)
  }
  return items.map(clone)
}

function linkSet(items, key) {
  return new Map(items.map((item) => [item.id, new Set(item[key] ?? [])]))
}

function addLink(map, ownerId, targetId) {
  map.get(ownerId)?.add(targetId)
}

function assertKnownLinks(linkMap, known, field) {
  for (const [ownerId, targetIds] of linkMap) {
    for (const targetId of targetIds) {
      if (!known.has(targetId)) throw new ReferenceBridgeError('unresolved-link', `${field} for ${ownerId} points to ${targetId}`)
    }
  }
}

function toArray(map, id) {
  return [...(map.get(id) ?? [])]
}

function projectPlan(plan, planArtifacts, planReferences) {
  return {
    kind: plan.kind,
    schemaVersion: plan.schemaVersion,
    id: plan.id,
    title: plan.title,
    status: plan.status,
    items: plan.items.map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      ...(item.dependsOn === undefined ? {} : { dependsOn: [...item.dependsOn] }),
    })),
    ...(plan.sessionIds === undefined ? {} : { sessionIds: [...plan.sessionIds] }),
    artifactIds: toArray(planArtifacts, plan.id),
    knowledgeReferenceIds: toArray(planReferences, plan.id),
    ...(plan.updatedAt === undefined ? {} : { updatedAt: plan.updatedAt }),
  }
}

function projectArtifact(artifact, artifactPlans, artifactReferences) {
  return {
    kind: artifact.kind,
    schemaVersion: artifact.schemaVersion,
    id: artifact.id,
    title: artifact.title,
    artifactType: artifact.artifactType,
    visibility: artifact.visibility,
    ref: artifact.ref,
    ...(artifact.contentHash === undefined ? {} : { contentHash: artifact.contentHash }),
    ...(artifact.updatedAt === undefined ? {} : { updatedAt: artifact.updatedAt }),
    planIds: toArray(artifactPlans, artifact.id),
    knowledgeReferenceIds: toArray(artifactReferences, artifact.id),
  }
}

function projectReference(reference, referencePlans, referenceArtifacts) {
  return {
    kind: reference.kind,
    schemaVersion: reference.schemaVersion,
    id: reference.id,
    title: reference.title,
    provider: reference.provider,
    visibility: reference.visibility,
    ref: reference.ref,
    ...(reference.contentHash === undefined ? {} : { contentHash: reference.contentHash }),
    ...(reference.updatedAt === undefined ? {} : { updatedAt: reference.updatedAt }),
    planIds: toArray(referencePlans, reference.id),
    artifactIds: toArray(referenceArtifacts, reference.id),
  }
}

/**
 * Resolve public links between plans, artifacts, and knowledge references.
 * This function only accepts contract metadata and returns an immutable-by-
 * convention JSON projection. It never reads a file, follows a URL, or
 * uploads a document.
 */
export function createReferenceSnapshot({ plans, artifacts, knowledgeReferences } = {}) {
  const planList = normalizeList(plans, 'plan', 'plans')
  const artifactList = normalizeList(artifacts, 'artifact', 'artifacts')
  const referenceList = normalizeList(knowledgeReferences, 'knowledge-reference', 'knowledgeReferences')
  const planIds = new Set(planList.map((item) => item.id))
  const artifactIds = new Set(artifactList.map((item) => item.id))
  const referenceIds = new Set(referenceList.map((item) => item.id))

  const planArtifacts = linkSet(planList, 'artifactIds')
  const planReferences = linkSet(planList, 'knowledgeReferenceIds')
  const artifactPlans = linkSet(artifactList, 'planIds')
  const artifactReferences = linkSet(artifactList, 'knowledgeReferenceIds')
  const referencePlans = linkSet(referenceList, 'planIds')
  const referenceArtifacts = linkSet(referenceList, 'artifactIds')

  assertKnownLinks(planArtifacts, artifactIds, 'plan.artifactIds')
  assertKnownLinks(planReferences, referenceIds, 'plan.knowledgeReferenceIds')
  assertKnownLinks(artifactPlans, planIds, 'artifact.planIds')
  assertKnownLinks(artifactReferences, referenceIds, 'artifact.knowledgeReferenceIds')
  assertKnownLinks(referencePlans, planIds, 'knowledge-reference.planIds')
  assertKnownLinks(referenceArtifacts, artifactIds, 'knowledge-reference.artifactIds')

  for (const [planId, ids] of planArtifacts) {
    for (const artifactId of ids) addLink(artifactPlans, artifactId, planId)
  }
  for (const [planId, ids] of planReferences) {
    for (const referenceId of ids) addLink(referencePlans, referenceId, planId)
  }
  for (const [artifactId, ids] of artifactPlans) {
    for (const planId of ids) addLink(planArtifacts, planId, artifactId)
  }
  for (const [artifactId, ids] of artifactReferences) {
    for (const referenceId of ids) addLink(referenceArtifacts, referenceId, artifactId)
  }
  for (const [referenceId, ids] of referencePlans) {
    for (const planId of ids) addLink(planReferences, planId, referenceId)
  }
  for (const [referenceId, ids] of referenceArtifacts) {
    for (const artifactId of ids) addLink(artifactReferences, artifactId, referenceId)
  }

  // Transitive links make the relationship traceable from any panel while
  // keeping the payload to bounded identifiers rather than document content.
  for (const [planId, ids] of planArtifacts) {
    for (const artifactId of ids) {
      for (const referenceId of artifactReferences.get(artifactId) ?? []) addLink(planReferences, planId, referenceId)
    }
  }
  for (const [artifactId, ids] of artifactReferences) {
    for (const referenceId of ids) {
      for (const planId of referencePlans.get(referenceId) ?? []) addLink(artifactPlans, planId, artifactId)
    }
  }
  for (const [planId, ids] of planReferences) {
    for (const referenceId of ids) {
      for (const artifactId of referenceArtifacts.get(referenceId) ?? []) addLink(planArtifacts, planId, artifactId)
    }
  }

  return {
    plans: planList.map((plan) => projectPlan(plan, planArtifacts, planReferences)),
    artifacts: artifactList.map((artifact) => projectArtifact(artifact, artifactPlans, artifactReferences)),
    knowledgeReferences: referenceList.map((reference) => projectReference(reference, referencePlans, referenceArtifacts)),
  }
}

/**
 * Create a local provider that exposes reference metadata only. Providers are
 * deliberately read-only here; file/network synchronization belongs to a
 * later scenario adapter and must not be implied by this core interface.
 */
export function createReferenceOnlyProvider({ providerId, references = [] } = {}) {
  if (!KNOWLEDGE_PROVIDER_IDS.includes(providerId)) {
    throw new ReferenceBridgeError('unsupported-provider', 'providerId is not allowlisted')
  }
  const normalized = normalizeList(references, 'knowledge-reference', 'references')
  if (normalized.some((reference) => reference.provider !== providerId)) {
    throw new ReferenceBridgeError('provider-mismatch', 'reference provider does not match providerId')
  }
  const byId = new Map(normalized.map((reference) => [reference.id, reference]))
  return Object.freeze({
    id: providerId,
    async listReferences() {
      return normalized.map(clone)
    },
    async describeReference(referenceId) {
      const reference = byId.get(referenceId)
      return reference === undefined ? null : clone(reference)
    },
  })
}
