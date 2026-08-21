// src/contracts/index.mjs
var CONTRACT_NAME = "dsh-control-plane";
var CONTRACT_VERSION = "1.0";
var CONTRACT_KINDS = Object.freeze([
  "runtime",
  "profile",
  "preset",
  "session",
  "plan",
  "artifact",
  "knowledge-reference",
  "scenario"
]);
var SCHEMA_VERSION_PATTERN = /^(\d+)\.(\d+)$/;
var ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
var REF_PATTERN = /^(?:fixture|local-config|opaque):\/\/[a-z0-9][a-z0-9._/-]*$/;
var TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
var SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
var SOURCE_COMMIT_PATTERN = /^[0-9a-f]{40}$/;
var HTTPS_URL_PATTERN = /^https:\/\/[^\s]{1,220}$/;
var SCENARIO_LICENSES = ["MIT", "Apache-2.0", "GPL-3.0", "BSD-3-Clause", "CC-BY-4.0", "CC0-1.0", "custom", "unknown"];
var PRIVATE_TEXT_PATTERNS = [
  /\/Users\//,
  /\/Volumes\//,
  /\/private\//,
  /\/home\//,
  /(?:^|\n)[A-Za-z]:\\/,
  /(?:^|[^A-Za-z0-9])(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}/,
  /(?:^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}/,
  /(?:api[_-]?key|token|cookie|secret)\s*[:=]\s*["'][^"'\n]{12,}["']/i
];
var RULES = {
  runtime: {
    required: ["kind", "schemaVersion", "id", "label", "adapterId", "status"],
    fields: {
      kind: { type: "const", value: "runtime" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      label: { type: "label" },
      adapterId: { type: "id" },
      status: {
        type: "enum",
        values: ["registered", "ready", "starting", "running", "stopping", "stopped", "degraded", "error", "disabled"]
      },
      dshVersion: { type: "semver" },
      locationRef: { type: "ref" },
      profileIds: { type: "idArray" },
      capabilities: { type: "stringArray" }
    }
  },
  profile: {
    required: ["kind", "schemaVersion", "id", "label", "runtimeId", "mode", "status"],
    fields: {
      kind: { type: "const", value: "profile" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      label: { type: "label" },
      runtimeId: { type: "id" },
      mode: { type: "enum", values: ["headless", "tui", "web", "desktop", "custom"] },
      status: { type: "enum", values: ["registered", "ready", "disabled", "error"] },
      profileRef: { type: "ref" },
      presetIds: { type: "idArray" },
      capabilities: { type: "stringArray" }
    }
  },
  preset: {
    required: ["kind", "schemaVersion", "id", "label", "scope", "permissionMode"],
    fields: {
      kind: { type: "const", value: "preset" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      label: { type: "label" },
      scope: { type: "enum", values: ["runtime", "profile", "session"] },
      profileId: { type: "id" },
      permissionMode: { type: "enum", values: ["read-only", "workspace-write", "unspecified"] },
      modelRef: { type: "id" },
      promptRef: { type: "ref" },
      toolIds: { type: "idArray" }
    }
  },
  session: {
    required: ["kind", "schemaVersion", "id", "title", "runtimeId", "profileId", "presetId", "status", "createdAt", "updatedAt"],
    fields: {
      kind: { type: "const", value: "session" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      title: { type: "label" },
      runtimeId: { type: "id" },
      profileId: { type: "id" },
      presetId: { type: "id" },
      status: { type: "enum", values: ["created", "running", "paused", "stopped", "failed", "archived"] },
      createdAt: { type: "timestamp" },
      updatedAt: { type: "timestamp" },
      planIds: { type: "idArray" },
      knowledgeReferenceIds: { type: "idArray" }
    }
  },
  plan: {
    required: ["kind", "schemaVersion", "id", "title", "status", "items"],
    fields: {
      kind: { type: "const", value: "plan" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      title: { type: "label" },
      status: { type: "enum", values: ["draft", "active", "blocked", "completed", "archived"] },
      items: { type: "planItems" },
      sessionIds: { type: "idArray" },
      artifactIds: { type: "idArray" },
      knowledgeReferenceIds: { type: "idArray" },
      updatedAt: { type: "timestamp" }
    }
  },
  artifact: {
    required: ["kind", "schemaVersion", "id", "title", "artifactType", "visibility", "ref"],
    fields: {
      kind: { type: "const", value: "artifact" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      title: { type: "label" },
      artifactType: { type: "enum", values: ["markdown", "plan-export", "index", "attachment", "unknown"] },
      visibility: { type: "enum", values: ["public", "private", "unknown"] },
      ref: { type: "ref" },
      contentHash: { type: "contentHash" },
      updatedAt: { type: "timestamp" },
      planIds: { type: "idArray" },
      knowledgeReferenceIds: { type: "idArray" }
    }
  },
  "knowledge-reference": {
    required: ["kind", "schemaVersion", "id", "title", "provider", "visibility", "ref"],
    fields: {
      kind: { type: "const", value: "knowledge-reference" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      title: { type: "label" },
      provider: { type: "enum", values: ["manual", "file", "repository", "url", "plugin"] },
      visibility: { type: "enum", values: ["public", "private", "unknown"] },
      ref: { type: "ref" },
      contentHash: { type: "contentHash" },
      updatedAt: { type: "timestamp" },
      planIds: { type: "idArray" },
      artifactIds: { type: "idArray" }
    }
  },
  scenario: {
    required: ["kind", "schemaVersion", "id", "title", "adapterId", "status", "source", "planId", "topics", "questionSet"],
    fields: {
      kind: { type: "const", value: "scenario" },
      schemaVersion: { type: "schemaVersion" },
      id: { type: "id" },
      title: { type: "label" },
      adapterId: { type: "id" },
      status: { type: "enum", values: ["available", "active", "paused", "completed", "disabled", "error"] },
      source: { type: "scenarioSource" },
      planId: { type: "id" },
      sessionIds: { type: "idArray" },
      artifactIds: { type: "idArray" },
      knowledgeReferenceIds: { type: "idArray" },
      topics: { type: "scenarioTopics" },
      questionSet: { type: "questionSet" }
    }
  }
};
var REFERENCE_ONLY_FORBIDDEN_KEYS = /* @__PURE__ */ new Set([
  "content",
  "body",
  "fullText",
  "markdown",
  "markdownContent",
  "messages",
  "question",
  "questionText",
  "answer",
  "answers",
  "choice",
  "explanation",
  "html",
  "code",
  "rawChat",
  "rawContent",
  "transcript"
]);
var ContractValidationError = class extends Error {
  constructor(errors) {
    super(`Invalid ${CONTRACT_NAME} contract: ${errors.join("; ")}`);
    this.name = "ContractValidationError";
    this.errors = Object.freeze([...errors]);
  }
};
function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function isPlainObject(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function inspectJsonSafe(value, path, seen, errors) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) errors.push(`${path} must contain finite numbers`);
    return;
  }
  if (typeof value !== "object") {
    errors.push(`${path} must contain only JSON values`);
    return;
  }
  if (seen.has(value)) {
    errors.push(`${path} must not contain cycles`);
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectJsonSafe(item, `${path}[${index}]`, seen, errors));
    seen.delete(value);
    return;
  }
  if (!isPlainObject(value)) {
    errors.push(`${path} must contain plain objects only`);
    seen.delete(value);
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (["__proto__", "constructor", "prototype", "toJSON"].includes(key)) {
      errors.push(`${path}.${key} is not allowed`);
      continue;
    }
    inspectJsonSafe(item, `${path}.${key}`, seen, errors);
  }
  seen.delete(value);
}
function inspectPublicText(value, path, seen, errors) {
  if (typeof value === "string") {
    for (const pattern of PRIVATE_TEXT_PATTERNS) {
      if (pattern.test(value)) errors.push(`${path} crosses the public safe-core boundary`);
    }
    return;
  }
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => inspectPublicText(item, `${path}[${index}]`, seen, errors));
  } else if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (REFERENCE_ONLY_FORBIDDEN_KEYS.has(key)) errors.push(`${path}.${key} is not allowed across the reference-only boundary`);
      inspectPublicText(item, `${path}.${key}`, seen, errors);
    }
  }
  seen.delete(value);
}
function parseVersion(version) {
  if (typeof version !== "string") return null;
  const match = SCHEMA_VERSION_PATTERN.exec(version);
  if (match === null) return null;
  return { major: Number(match[1]), minor: Number(match[2]) };
}
function isCompatibleSchemaVersion(version, current = CONTRACT_VERSION) {
  const candidate = parseVersion(version);
  const baseline = parseVersion(current);
  return candidate !== null && baseline !== null && candidate.major === baseline.major;
}
function validateField(value, path, rule, errors) {
  if (rule.type === "const") {
    if (value !== rule.value) errors.push(`${path} must equal the contract kind`);
    return;
  }
  if (rule.type === "schemaVersion") {
    if (!isCompatibleSchemaVersion(value)) errors.push(`${path} must use a compatible major.minor version`);
    return;
  }
  if (rule.type === "id") {
    if (typeof value !== "string" || value.length > 120 || !ID_PATTERN.test(value)) errors.push(`${path} must be a lowercase public identifier`);
    return;
  }
  if (rule.type === "label") {
    if (typeof value !== "string" || value.trim().length === 0 || value.length > 200) errors.push(`${path} must be a non-empty short label`);
    return;
  }
  if (rule.type === "semver") {
    if (typeof value !== "string" || !SEMVER_PATTERN.test(value)) errors.push(`${path} must be a semantic DSH version`);
    return;
  }
  if (rule.type === "timestamp") {
    if (typeof value !== "string" || !TIMESTAMP_PATTERN.test(value)) errors.push(`${path} must be an RFC 3339 UTC timestamp`);
    return;
  }
  if (rule.type === "ref") {
    if (typeof value !== "string" || value.length > 240 || !REF_PATTERN.test(value)) errors.push(`${path} must be an opaque public reference`);
    return;
  }
  if (rule.type === "enum") {
    if (typeof value !== "string" || !rule.values.includes(value)) errors.push(`${path} must use a supported enum value`);
    return;
  }
  if (rule.type === "stringArray" || rule.type === "idArray") {
    if (!Array.isArray(value) || value.length > 64) {
      errors.push(`${path} must be an array with at most 64 entries`);
      return;
    }
    const itemRule = rule.type === "idArray" ? { type: "id" } : { type: "label" };
    const values = /* @__PURE__ */ new Set();
    value.forEach((item, index) => {
      validateField(item, `${path}[${index}]`, itemRule, errors);
      if (typeof item === "string") {
        if (values.has(item)) errors.push(`${path} must not contain duplicate entries`);
        values.add(item);
      }
    });
    return;
  }
  if (rule.type === "contentHash") {
    if (typeof value !== "string" || !/^sha256:[a-f0-9]{64}$/.test(value)) errors.push(`${path} must be a sha256 reference`);
    return;
  }
  if (rule.type === "scenarioSource") {
    validateScenarioSource(value, path, errors);
    return;
  }
  if (rule.type === "scenarioTopics") {
    validateScenarioTopics(value, path, errors);
    return;
  }
  if (rule.type === "questionSet") {
    validateQuestionSet(value, path, errors);
    return;
  }
  if (rule.type === "planItems") {
    if (!Array.isArray(value) || value.length > 128) {
      errors.push(`${path} must be an array with at most 128 items`);
      return;
    }
    const ids = /* @__PURE__ */ new Set();
    value.forEach((item, index) => {
      const itemPath = `${path}[${index}]`;
      if (!isPlainObject(item)) {
        errors.push(`${itemPath} must be a plain object`);
        return;
      }
      if (typeof item.id !== "string" || !ID_PATTERN.test(item.id)) errors.push(`${itemPath}.id must be a lowercase public identifier`);
      if (ids.has(item.id)) errors.push(`${path} must not contain duplicate item ids`);
      ids.add(item.id);
      if (typeof item.title !== "string" || item.title.trim().length === 0 || item.title.length > 200) errors.push(`${itemPath}.title must be a non-empty short label`);
      if (!["todo", "in-progress", "blocked", "done", "skipped"].includes(item.status)) errors.push(`${itemPath}.status must use a supported item status`);
      if (item.dependsOn !== void 0) validateField(item.dependsOn, `${itemPath}.dependsOn`, { type: "idArray" }, errors);
    });
  }
}
function validateScenarioSource(value, path, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${path} must be a plain source metadata object`);
    return;
  }
  if (!["repository", "fixture"].includes(value.sourceType)) errors.push(`${path}.sourceType must use a supported source type`);
  if (typeof value.commit !== "string" || !SOURCE_COMMIT_PATTERN.test(value.commit)) errors.push(`${path}.commit must be a bounded lowercase commit id`);
  if (typeof value.license !== "string" || !SCENARIO_LICENSES.includes(value.license)) errors.push(`${path}.license must use a supported license status`);
  if (value.sourceType === "repository") {
    if (typeof value.repositoryUrl !== "string" || !HTTPS_URL_PATTERN.test(value.repositoryUrl)) errors.push(`${path}.repositoryUrl must be an https URL`);
  } else if (typeof value.sourceRef !== "string" || !REF_PATTERN.test(value.sourceRef)) {
    errors.push(`${path}.sourceRef must be an opaque fixture reference`);
  }
  if (value.release !== void 0 && (typeof value.release !== "string" || value.release.length === 0 || value.release.length > 120)) {
    errors.push(`${path}.release must be a bounded release label`);
  }
}
function validateScenarioTopics(value, path, errors) {
  if (!Array.isArray(value) || value.length > 64) {
    errors.push(`${path} must be an array with at most 64 topics`);
    return;
  }
  const ids = /* @__PURE__ */ new Set();
  value.forEach((topic, index) => {
    const topicPath = `${path}[${index}]`;
    if (!isPlainObject(topic)) {
      errors.push(`${topicPath} must be a plain object`);
      return;
    }
    if (typeof topic.id !== "string" || !ID_PATTERN.test(topic.id)) errors.push(`${topicPath}.id must be a lowercase public identifier`);
    if (ids.has(topic.id)) errors.push(`${path} must not contain duplicate topic ids`);
    ids.add(topic.id);
    if (typeof topic.title !== "string" || topic.title.trim().length === 0 || topic.title.length > 200) errors.push(`${topicPath}.title must be a non-empty short label`);
    if (!Number.isInteger(topic.questionCount) || topic.questionCount < 0 || topic.questionCount > 1e4) errors.push(`${topicPath}.questionCount must be between 0 and 10000`);
    if (!Number.isInteger(topic.answeredCount) || topic.answeredCount < 0 || topic.answeredCount > (Number.isInteger(topic.questionCount) ? topic.questionCount : 1e4)) errors.push(`${topicPath}.answeredCount must not exceed questionCount`);
    if (!Number.isInteger(topic.progress) || topic.progress < 0 || topic.progress > 100) errors.push(`${topicPath}.progress must be between 0 and 100`);
    if (!["todo", "in-progress", "completed"].includes(topic.status)) errors.push(`${topicPath}.status must use a supported topic status`);
  });
}
function validateQuestionSet(value, path, errors) {
  if (!isPlainObject(value)) {
    errors.push(`${path} must be a plain question-set summary`);
    return;
  }
  if (!Number.isInteger(value.total) || value.total < 0 || value.total > 1e4) errors.push(`${path}.total must be between 0 and 10000`);
  if (!Number.isInteger(value.answered) || value.answered < 0 || value.answered > (Number.isInteger(value.total) ? value.total : 1e4)) errors.push(`${path}.answered must not exceed total`);
  if (!["practice", "interview", "mixed"].includes(value.mode)) errors.push(`${path}.mode must use a supported question-set mode`);
  validateField(value.topicIds, `${path}.topicIds`, { type: "idArray" }, errors);
}
function validateContract(value, expectedKind) {
  const errors = [];
  inspectJsonSafe(value, "$", /* @__PURE__ */ new Set(), errors);
  inspectPublicText(value, "$", /* @__PURE__ */ new Set(), errors);
  if (!isPlainObject(value)) {
    errors.push("$ must be a plain object");
    return errors;
  }
  const kind = expectedKind ?? value.kind;
  if (!CONTRACT_KINDS.includes(kind)) {
    errors.push("kind must be one of the public contract kinds");
    return errors;
  }
  const rules = RULES[kind];
  for (const required of rules.required) {
    if (!hasOwn(value, required)) errors.push(`${required} is required`);
  }
  for (const [field, rule] of Object.entries(rules.fields)) {
    if (hasOwn(value, field)) validateField(value[field], `$.${field}`, rule, errors);
  }
  if (expectedKind !== void 0 && value.kind !== expectedKind) errors.push("kind does not match the requested contract");
  return errors;
}
function assertValidContract(value, expectedKind) {
  const errors = validateContract(value, expectedKind);
  if (errors.length > 0) throw new ContractValidationError(errors);
  return value;
}

// src/scenarios/index.mjs
var SCENARIO_ADAPTER_IDS = Object.freeze([
  "generic-project",
  "developer-workspace",
  "brandos",
  "interview-learning"
]);
var SYNTHETIC_COMMIT = "0000000000000000000000000000000000000000";
var EMPTY_HASH = `sha256:${"0".repeat(64)}`;
var INTERVIEW_SOURCE = Object.freeze({
  sourceType: "repository",
  repositoryUrl: "https://github.com/Harzva/Agent-Job-Interview",
  commit: "c073c8e0c026d5e38064136062641d86f244012e",
  license: "unknown"
});
var INTERVIEW_TOPICS = Object.freeze([
  ["demand-validation", "\u4EA7\u51FA\u8DEF\u5F84\u4E0E\u9700\u6C42\u9A8C\u8BC1", 50],
  ["metrics", "\u6307\u6807\u4F53\u7CFB\u4E0E\u6570\u636E\u9A71\u52A8", 50],
  ["evaluation", "\u8BC4\u4F30\u4F53\u7CFB\u56DB\u9636\u6BB5", 47],
  ["fault-tolerance", "\u5BB9\u9519\u515C\u5E95\u94FE\u8DEF", 48],
  ["memory", "Memory \u5206\u5C42\u8BBE\u8BA1", 47],
  ["multi-agent", "Multi-Agent \u67B6\u6784", 50],
  ["state-management", "\u72B6\u6001\u7BA1\u7406", 50],
  ["ops-deployment", "\u8FD0\u7EF4\u90E8\u7F72", 50],
  ["cost-optimization", "\u6210\u672C\u4F18\u5316", 50],
  ["security", "\u5B89\u5168\u5408\u89C4", 45],
  ["tool-ops", "\u5DE5\u5177\u8FD0\u7EF4", 39],
  ["prompt-ops", "Prompt \u8FD0\u7EF4", 45],
  ["data-flywheel", "\u6570\u636E\u98DE\u8F6E", 35],
  ["hitl", "HITL\uFF08\u4EBA\u673A\u534F\u540C\uFF09", 41]
]);
function clone(value) {
  return structuredClone(value);
}
function fixtureSource(adapterId) {
  return {
    sourceType: "fixture",
    sourceRef: `fixture://scenarios/${adapterId}`,
    commit: SYNTHETIC_COMMIT,
    release: "fixture",
    license: "unknown"
  };
}
function makeTopics(definitions, progress = {}) {
  return definitions.map(([id, title, questionCount]) => {
    const answeredCount = progress[id]?.answeredCount ?? 0;
    const percentage = questionCount === 0 ? 0 : Math.floor(answeredCount / questionCount * 100);
    return {
      id,
      title,
      questionCount,
      answeredCount,
      progress: Math.max(0, Math.min(100, progress[id]?.progress ?? percentage)),
      status: progress[id]?.status ?? (answeredCount === 0 ? "todo" : answeredCount >= questionCount ? "completed" : "in-progress")
    };
  });
}
function makeSnapshot({ adapterId, title, source, topicDefinitions, progress = {}, mode = "practice" }) {
  const topics = makeTopics(topicDefinitions, progress);
  const planId = `plan.scenario.${adapterId}`;
  const sessionId = `session.scenario.${adapterId}`;
  const artifactId = `artifact.scenario.${adapterId}.guide`;
  const knowledgeReferenceId = `knowledge.scenario.${adapterId}.source`;
  const total = topics.reduce((sum, topic) => sum + topic.questionCount, 0);
  const answered = topics.reduce((sum, topic) => sum + topic.answeredCount, 0);
  const plan = {
    kind: "plan",
    schemaVersion: "1.0",
    id: planId,
    title: `${title} plan`,
    status: answered === total && total > 0 ? "completed" : "active",
    items: topics.map((topic) => ({
      id: `item.${adapterId}.${topic.id}`,
      title: topic.title,
      status: topic.status === "completed" ? "done" : topic.status === "in-progress" ? "in-progress" : "todo"
    })),
    sessionIds: [sessionId],
    artifactIds: [artifactId],
    knowledgeReferenceIds: [knowledgeReferenceId]
  };
  const artifact = {
    kind: "artifact",
    schemaVersion: "1.0",
    id: artifactId,
    title: `${title} public metadata guide`,
    artifactType: "markdown",
    visibility: "public",
    ref: `fixture://scenarios/${adapterId}/guide`,
    contentHash: EMPTY_HASH,
    planIds: [planId],
    knowledgeReferenceIds: [knowledgeReferenceId]
  };
  const knowledgeReference = {
    kind: "knowledge-reference",
    schemaVersion: "1.0",
    id: knowledgeReferenceId,
    title: `${title} source metadata`,
    provider: source.sourceType === "repository" ? "repository" : "manual",
    visibility: "public",
    ref: `opaque://scenarios/${adapterId}/source`,
    contentHash: EMPTY_HASH,
    planIds: [planId],
    artifactIds: [artifactId]
  };
  const session = {
    kind: "session",
    schemaVersion: "1.0",
    id: sessionId,
    title: `${title} synthetic session`,
    runtimeId: "runtime.fixture.official",
    profileId: "profile.fixture.web",
    presetId: "preset.fixture.standard",
    status: "created",
    createdAt: "2026-08-21T00:00:00Z",
    updatedAt: "2026-08-21T00:00:00Z",
    planIds: [planId],
    knowledgeReferenceIds: [knowledgeReferenceId]
  };
  const scenario = {
    kind: "scenario",
    schemaVersion: "1.0",
    id: `scenario.${adapterId}`,
    title,
    adapterId,
    status: "active",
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
      topicIds: topics.map((topic) => topic.id)
    }
  };
  return { scenario, plan, session, artifacts: [artifact], knowledgeReferences: [knowledgeReference] };
}
function assertLinkedIds(scenario, snapshot) {
  if (!Array.isArray(snapshot.artifacts) || !Array.isArray(snapshot.knowledgeReferences)) {
    throw new TypeError("scenario snapshot artifacts and knowledgeReferences must be arrays");
  }
  if (snapshot.plan.id !== scenario.planId) throw new TypeError("scenario planId must match the snapshot plan");
  const sessionIds = /* @__PURE__ */ new Set([snapshot.session.id]);
  if (scenario.sessionIds?.some((id) => !sessionIds.has(id))) throw new TypeError("scenario sessionIds must resolve in the snapshot");
  const artifactIds = new Set(snapshot.artifacts.map((artifact) => artifact.id));
  if (scenario.artifactIds?.some((id) => !artifactIds.has(id))) throw new TypeError("scenario artifactIds must resolve in the snapshot");
  const referenceIds = new Set(snapshot.knowledgeReferences.map((reference) => reference.id));
  if (scenario.knowledgeReferenceIds?.some((id) => !referenceIds.has(id))) throw new TypeError("scenario knowledgeReferenceIds must resolve in the snapshot");
  const topicIds = scenario.topics.map((topic) => topic.id);
  if (topicIds.length !== scenario.questionSet.topicIds.length || topicIds.some((id, index) => id !== scenario.questionSet.topicIds[index])) {
    throw new TypeError("scenario questionSet.topicIds must match topics in order");
  }
  const total = scenario.topics.reduce((sum, topic) => sum + topic.questionCount, 0);
  const answered = scenario.topics.reduce((sum, topic) => sum + topic.answeredCount, 0);
  if (total !== scenario.questionSet.total || answered !== scenario.questionSet.answered) {
    throw new TypeError("scenario questionSet counts must match topic summaries");
  }
}
function createScenarioAdapter({ adapterId, snapshot } = {}) {
  if (typeof adapterId !== "string" || !/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(adapterId)) {
    throw new TypeError("adapterId must be a lowercase public identifier");
  }
  if (snapshot === null || typeof snapshot !== "object") throw new TypeError("snapshot must be a public metadata object");
  assertValidContract(snapshot.scenario, "scenario");
  assertValidContract(snapshot.plan, "plan");
  assertValidContract(snapshot.session, "session");
  for (const artifact of snapshot.artifacts ?? []) assertValidContract(artifact, "artifact");
  for (const reference of snapshot.knowledgeReferences ?? []) assertValidContract(reference, "knowledge-reference");
  if (snapshot.scenario.adapterId !== adapterId) throw new TypeError("adapterId must match scenario.adapterId");
  assertLinkedIds(snapshot.scenario, snapshot);
  const immutable = clone(snapshot);
  return Object.freeze({
    id: adapterId,
    describe() {
      return clone(immutable.scenario);
    },
    getPlan() {
      return clone(immutable.plan);
    },
    getSession() {
      return clone(immutable.session);
    },
    listTopics() {
      return clone(immutable.scenario.topics);
    },
    getQuestionSet() {
      return clone(immutable.scenario.questionSet);
    },
    listArtifacts() {
      return clone(immutable.artifacts ?? []);
    },
    listKnowledgeReferences() {
      return clone(immutable.knowledgeReferences ?? []);
    },
    getProjection() {
      const scenario = immutable.scenario;
      return {
        scenarioId: scenario.id,
        adapterId: scenario.adapterId,
        title: scenario.title,
        status: scenario.status,
        source: clone(scenario.source),
        planId: scenario.planId,
        sessionIds: [...scenario.sessionIds ?? []],
        artifactIds: [...scenario.artifactIds ?? []],
        knowledgeReferenceIds: [...scenario.knowledgeReferenceIds ?? []],
        topics: clone(scenario.topics),
        questionSet: clone(scenario.questionSet)
      };
    }
  });
}
function createGenericProjectAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: "generic-project",
    snapshot: makeSnapshot({
      adapterId: "generic-project",
      title: "Generic Project",
      source: options.source ?? fixtureSource("generic-project"),
      topicDefinitions: [
        ["scope", "Scope and outcomes", 12],
        ["delivery", "Delivery milestones", 12],
        ["review", "Review and learning", 12]
      ],
      progress: options.progress,
      mode: options.mode ?? "mixed"
    })
  });
}
function createDeveloperWorkspaceAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: "developer-workspace",
    snapshot: makeSnapshot({
      adapterId: "developer-workspace",
      title: "Developer Workspace",
      source: options.source ?? fixtureSource("developer-workspace"),
      topicDefinitions: [
        ["repository", "Repository orientation", 10],
        ["implementation", "Implementation loop", 16],
        ["verification", "Verification and recovery", 14]
      ],
      progress: options.progress,
      mode: options.mode ?? "mixed"
    })
  });
}
function createBrandOsAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: "brandos",
    snapshot: makeSnapshot({
      adapterId: "brandos",
      title: "BrandOS",
      source: options.source ?? fixtureSource("brandos"),
      topicDefinitions: [
        ["positioning", "Positioning and audience", 15],
        ["content", "Content operations", 18],
        ["measurement", "Measurement and iteration", 15]
      ],
      progress: options.progress,
      mode: options.mode ?? "mixed"
    })
  });
}
function createInterviewLearningAdapter(options = {}) {
  return createScenarioAdapter({
    adapterId: "interview-learning",
    snapshot: makeSnapshot({
      adapterId: "interview-learning",
      title: "Agent Interview Learning",
      source: options.source ?? INTERVIEW_SOURCE,
      topicDefinitions: options.topicDefinitions ?? INTERVIEW_TOPICS,
      progress: options.progress,
      mode: options.mode ?? "practice"
    })
  });
}
export {
  SCENARIO_ADAPTER_IDS,
  createBrandOsAdapter,
  createDeveloperWorkspaceAdapter,
  createGenericProjectAdapter,
  createInterviewLearningAdapter,
  createScenarioAdapter
};
