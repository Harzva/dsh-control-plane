import { z } from "zod";

const runtimeSchema = z.object({
  runtimeId: z.string().min(1).max(120),
  adapterId: z.enum(["official-dsh", "zhitro-dsh", "harvis-dev-dsh"]),
  profileId: z.string().min(1).max(120),
  status: z.enum(["registered", "ready", "starting", "running", "stopping", "stopped", "failed", "disabled"]),
  summary: z.string().max(240),
}).readonly();

const sessionSchema = z.object({
  sessionId: z.string().min(1).max(120),
  runtimeId: z.string().min(1).max(120),
  status: z.enum(["active", "idle", "closed", "failed"]),
  title: z.string().max(160),
}).readonly();

const planSchema = z.object({
  planId: z.string().min(1).max(120),
  title: z.string().max(160),
  status: z.enum(["planned", "active", "blocked", "complete"]),
  progress: z.number().int().min(0).max(100),
  artifactIds: z.array(z.string().min(1).max(120)).max(64).default([]),
  knowledgeReferenceIds: z.array(z.string().min(1).max(120)).max(64).default([]),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/).optional(),
}).readonly();

const artifactSchema = z.object({
  artifactId: z.string().min(1).max(120),
  title: z.string().max(160),
  artifactType: z.enum(["markdown", "plan-export", "index", "attachment", "unknown"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: z.string().regex(/^(?:fixture|local-config|opaque):\/\/[a-z0-9][a-z0-9._\/-]*$/).max(240),
  contentHash: z.string().regex(/^sha256:[a-f0-9]{64}$/).optional(),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/).optional(),
  planIds: z.array(z.string().min(1).max(120)).max(64),
  knowledgeReferenceIds: z.array(z.string().min(1).max(120)).max(64),
}).readonly();

const knowledgeReferenceSchema = z.object({
  referenceId: z.string().min(1).max(120),
  title: z.string().max(160),
  provider: z.enum(["manual", "file", "repository", "url", "plugin"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: z.string().regex(/^(?:fixture|local-config|opaque):\/\/[a-z0-9][a-z0-9._\/-]*$/).max(240),
  contentHash: z.string().regex(/^sha256:[a-f0-9]{64}$/).optional(),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/).optional(),
  planIds: z.array(z.string().min(1).max(120)).max(64),
  artifactIds: z.array(z.string().min(1).max(120)).max(64),
}).readonly();

const runtimeCatalogSchema = z.object({ runtimes: z.array(runtimeSchema).max(64) }).readonly();
const sessionBoardSchema = z.object({ sessions: z.array(sessionSchema).max(256) }).readonly();
const planPanelSchema = z.object({ plans: z.array(planSchema).max(256) }).readonly();
const artifactBoardSchema = z.object({ artifacts: z.array(artifactSchema).max(256) }).readonly();
const knowledgeReferenceCatalogSchema = z.object({ references: z.array(knowledgeReferenceSchema).max(256) }).readonly();

export const TYPERT = {
  package: "dsh-control-plane-host",
  face: "host",
  schemas: [],
  invocations: [
    {
      id: "dsh-control-plane-host#controlPlane/runtimeCatalog",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "runtimeCatalog",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane-host/types#RuntimeCatalog",
        schema: runtimeCatalogSchema,
      },
      sourceLocation: { file: "packages/host/src/index.ts", line: 1, column: 1 },
    },
    {
      id: "dsh-control-plane-host#controlPlane/sessionBoard",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "sessionBoard",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane-host/types#SessionBoard",
        schema: sessionBoardSchema,
      },
      sourceLocation: { file: "packages/host/src/index.ts", line: 1, column: 1 },
    },
    {
      id: "dsh-control-plane-host#controlPlane/planPanel",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "planPanel",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane-host/types#PlanPanel",
        schema: planPanelSchema,
      },
        sourceLocation: { file: "packages/host/src/index.ts", line: 1, column: 1 },
    },
    {
      id: "dsh-control-plane-host#controlPlane/artifactBoard",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "artifactBoard",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane-host/types#ArtifactBoard",
        schema: artifactBoardSchema,
      },
      sourceLocation: { file: "packages/host/src/index.ts", line: 1, column: 1 },
    },
    {
      id: "dsh-control-plane-host#controlPlane/knowledgeReferenceCatalog",
      service: "controlPlane",
      namespace: "controlPlane",
      method: "knowledgeReferenceCatalog",
      invocation: { kind: "direct" },
      parameters: [],
      result: {
        mode: "strict",
        typeSymbol: "dsh-control-plane-host/types#KnowledgeReferenceCatalog",
        schema: knowledgeReferenceCatalogSchema,
      },
      sourceLocation: { file: "packages/host/src/index.ts", line: 1, column: 1 },
    },
  ],
  model: {
    services: [],
    events: [],
    objects: [],
  },
};

export default TYPERT;
