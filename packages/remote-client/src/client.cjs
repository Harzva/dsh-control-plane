const { z } = require("zod");

const runtimeSchema = z.object({
  runtimeId: z.string(),
  adapterId: z.enum(["official-dsh", "zhitro-dsh", "harvis-dev-dsh"]),
  profileId: z.string(),
  status: z.enum(["registered", "ready", "starting", "running", "stopping", "stopped", "failed", "disabled"]),
  summary: z.string(),
}).readonly();

const sessionSchema = z.object({
  sessionId: z.string(),
  runtimeId: z.string(),
  status: z.enum(["active", "idle", "closed", "failed"]),
  title: z.string(),
}).readonly();

const planSchema = z.object({
  planId: z.string(),
  title: z.string(),
  status: z.enum(["planned", "active", "blocked", "complete"]),
  progress: z.number().int().min(0).max(100),
  artifactIds: z.array(z.string()).default([]),
  knowledgeReferenceIds: z.array(z.string()).default([]),
  updatedAt: z.string().optional(),
}).readonly();

const artifactSchema = z.object({
  artifactId: z.string(),
  title: z.string(),
  artifactType: z.enum(["markdown", "plan-export", "index", "attachment", "unknown"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: z.string(),
  contentHash: z.string().optional(),
  updatedAt: z.string().optional(),
  planIds: z.array(z.string()),
  knowledgeReferenceIds: z.array(z.string()),
}).readonly();

const knowledgeReferenceSchema = z.object({
  referenceId: z.string(),
  title: z.string(),
  provider: z.enum(["manual", "file", "repository", "url", "plugin"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: z.string(),
  contentHash: z.string().optional(),
  updatedAt: z.string().optional(),
  planIds: z.array(z.string()),
  artifactIds: z.array(z.string()),
}).readonly();

const scenarioSchema = z.object({
  scenarioId: z.string(),
  adapterId: z.string(),
  title: z.string(),
  status: z.enum(["available", "active", "paused", "completed", "disabled", "error"]),
  source: z.object({
    sourceType: z.enum(["repository", "fixture"]),
    repositoryUrl: z.string().optional(),
    sourceRef: z.string().optional(),
    commit: z.string().regex(/^[0-9a-f]{40}$/),
    release: z.string().optional(),
    license: z.enum(["MIT", "Apache-2.0", "GPL-3.0", "BSD-3-Clause", "CC-BY-4.0", "CC0-1.0", "custom", "unknown"]),
  }).readonly(),
  planId: z.string(),
  sessionIds: z.array(z.string()),
  artifactIds: z.array(z.string()),
  knowledgeReferenceIds: z.array(z.string()),
  topics: z.array(z.object({
    id: z.string(),
    title: z.string(),
    questionCount: z.number().int(),
    answeredCount: z.number().int(),
    progress: z.number().int(),
    status: z.enum(["todo", "in-progress", "completed"]),
  }).readonly()),
  questionSet: z.object({
    total: z.number().int(),
    answered: z.number().int(),
    mode: z.enum(["practice", "interview", "mixed"]),
    topicIds: z.array(z.string()),
  }).readonly(),
}).readonly();

const TYPERT_REMOTE = {
  package: "dsh-control-plane",
  descriptors: [
    {
      id: "dsh-control-plane#controlPlane/runtimeCatalog",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "runtimeCatalog",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#RuntimeCatalog",
        schema: z.object({ runtimes: z.array(runtimeSchema) }).readonly(),
      },
    },
    {
      id: "dsh-control-plane#controlPlane/sessionBoard",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "sessionBoard",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#SessionBoard",
        schema: z.object({ sessions: z.array(sessionSchema) }).readonly(),
      },
    },
    {
      id: "dsh-control-plane#controlPlane/planPanel",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "planPanel",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#PlanPanel",
        schema: z.object({ plans: z.array(planSchema) }).readonly(),
      },
    },
    {
      id: "dsh-control-plane#controlPlane/artifactBoard",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "artifactBoard",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#ArtifactBoard",
        schema: z.object({ artifacts: z.array(artifactSchema) }).readonly(),
      },
    },
    {
      id: "dsh-control-plane#controlPlane/knowledgeReferenceCatalog",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "knowledgeReferenceCatalog",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#KnowledgeReferenceCatalog",
        schema: z.object({ references: z.array(knowledgeReferenceSchema) }).readonly(),
      },
    },
    {
      id: "dsh-control-plane#controlPlane/scenarioCatalog",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "scenarioCatalog",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane/types#ScenarioCatalog",
        schema: z.object({ scenarios: z.array(scenarioSchema) }).readonly(),
      },
    },
  ],
};

const inject = ["remote"];

async function apply(ctx) {
  const dispose = await ctx.remote.$mount(TYPERT_REMOTE);
  return async () => {
    await dispose();
  };
}

module.exports = { apply, inject };
