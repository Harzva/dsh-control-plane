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
