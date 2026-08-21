import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { z } from "zod";
import { createReferenceSnapshot } from "../../../lib/bridge.js";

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

const opaqueReference = z.string().regex(/^(?:fixture|local-config|opaque):\/\/[a-z0-9][a-z0-9._\/-]*$/).max(240);
const idArray = z.array(z.string().min(1).max(120)).max(64).default([]);
const artifactSchema = z.object({
  artifactId: z.string().min(1).max(120),
  title: z.string().max(160),
  artifactType: z.enum(["markdown", "plan-export", "index", "attachment", "unknown"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: opaqueReference,
  contentHash: z.string().regex(/^sha256:[a-f0-9]{64}$/).optional(),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/).optional(),
  planIds: idArray,
  knowledgeReferenceIds: idArray,
}).readonly();
const knowledgeReferenceSchema = z.object({
  referenceId: z.string().min(1).max(120),
  title: z.string().max(160),
  provider: z.enum(["manual", "file", "repository", "url", "plugin"]),
  visibility: z.enum(["public", "private", "unknown"]),
  ref: opaqueReference,
  contentHash: z.string().regex(/^sha256:[a-f0-9]{64}$/).optional(),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/).optional(),
  planIds: idArray,
  artifactIds: idArray,
}).readonly();
const scenarioSourceSchema = z.object({
  sourceType: z.enum(["repository", "fixture"]),
  repositoryUrl: z.string().regex(/^https:\/\/[^\s]{1,220}$/).optional(),
  sourceRef: opaqueReference.optional(),
  commit: z.string().regex(/^[0-9a-f]{40}$/),
  release: z.string().min(1).max(120).optional(),
  license: z.enum(["MIT", "Apache-2.0", "GPL-3.0", "BSD-3-Clause", "CC-BY-4.0", "CC0-1.0", "custom", "unknown"]),
}).readonly();
const scenarioTopicSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().max(160),
  questionCount: z.number().int().min(0).max(10000),
  answeredCount: z.number().int().min(0).max(10000),
  progress: z.number().int().min(0).max(100),
  status: z.enum(["todo", "in-progress", "completed"]),
}).readonly();
const questionSetSchema = z.object({
  total: z.number().int().min(0).max(10000),
  answered: z.number().int().min(0).max(10000),
  mode: z.enum(["practice", "interview", "mixed"]),
  topicIds: idArray,
}).readonly();
const scenarioSchema = z.object({
  scenarioId: z.string().min(1).max(120),
  adapterId: z.string().regex(/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/),
  title: z.string().max(160),
  status: z.enum(["available", "active", "paused", "completed", "disabled", "error"]),
  source: scenarioSourceSchema,
  planId: z.string().min(1).max(120),
  sessionIds: idArray,
  artifactIds: idArray,
  knowledgeReferenceIds: idArray,
  topics: z.array(scenarioTopicSchema).max(64),
  questionSet: questionSetSchema,
}).readonly();

const configSchema = z.object({
  runtimes: z.array(runtimeSchema).max(64).default([]),
  sessions: z.array(sessionSchema).max(256).default([]),
  plans: z.array(planSchema).max(256).default([]),
  artifacts: z.array(artifactSchema).max(256).default([]),
  knowledgeReferences: z.array(knowledgeReferenceSchema).max(256).default([]),
  scenarios: z.array(scenarioSchema).max(64).default([]),
}).default({});

const PLAN_STATUS = {
  planned: "draft",
  active: "active",
  blocked: "blocked",
  complete: "completed",
};

function toBridgeSnapshot(config) {
  return createReferenceSnapshot({
    plans: config.plans.map((plan) => ({
      kind: "plan",
      schemaVersion: "1.0",
      id: plan.planId,
      title: plan.title,
      status: PLAN_STATUS[plan.status],
      items: [],
      artifactIds: plan.artifactIds,
      knowledgeReferenceIds: plan.knowledgeReferenceIds,
      ...(plan.updatedAt === undefined ? {} : { updatedAt: plan.updatedAt }),
    })),
    artifacts: config.artifacts.map((artifact) => ({
      kind: "artifact",
      schemaVersion: "1.0",
      id: artifact.artifactId,
      title: artifact.title,
      artifactType: artifact.artifactType,
      visibility: artifact.visibility,
      ref: artifact.ref,
      ...(artifact.contentHash === undefined ? {} : { contentHash: artifact.contentHash }),
      ...(artifact.updatedAt === undefined ? {} : { updatedAt: artifact.updatedAt }),
      planIds: artifact.planIds,
      knowledgeReferenceIds: artifact.knowledgeReferenceIds,
    })),
    knowledgeReferences: config.knowledgeReferences.map((reference) => ({
      kind: "knowledge-reference",
      schemaVersion: "1.0",
      id: reference.referenceId,
      title: reference.title,
      provider: reference.provider,
      visibility: reference.visibility,
      ref: reference.ref,
      ...(reference.contentHash === undefined ? {} : { contentHash: reference.contentHash }),
      ...(reference.updatedAt === undefined ? {} : { updatedAt: reference.updatedAt }),
      planIds: reference.planIds,
      artifactIds: reference.artifactIds,
    })),
  });
}

function detached(value) {
  return structuredClone(value);
}

/**
 * Host-only read projection. Machine-specific values enter through ignored
 * Profile configuration; only bounded scalar summaries cross the Remote.
 */
export class ControlPlaneGateway extends TypertRemoteService {
  static Config = configSchema;
  static inject = [];

  constructor(ctx, config = {}) {
    super(ctx, "controlPlane");
    this.snapshot = configSchema.parse(config);
    this.referenceSnapshot = toBridgeSnapshot(this.snapshot);
  }

  runtimeCatalog() {
    return { runtimes: detached(this.snapshot.runtimes) };
  }

  sessionBoard() {
    return { sessions: detached(this.snapshot.sessions) };
  }

  planPanel() {
    const links = new Map(this.referenceSnapshot.plans.map((plan) => [plan.id, plan]));
    return {
      plans: detached(this.snapshot.plans.map((plan) => ({
        ...plan,
        artifactIds: links.get(plan.planId)?.artifactIds ?? [],
        knowledgeReferenceIds: links.get(plan.planId)?.knowledgeReferenceIds ?? [],
      }))),
    };
  }

  artifactBoard() {
    return {
      artifacts: detached(this.referenceSnapshot.artifacts.map((artifact) => ({
        artifactId: artifact.id,
        title: artifact.title,
        artifactType: artifact.artifactType,
        visibility: artifact.visibility,
        ref: artifact.ref,
        ...(artifact.contentHash === undefined ? {} : { contentHash: artifact.contentHash }),
        ...(artifact.updatedAt === undefined ? {} : { updatedAt: artifact.updatedAt }),
        planIds: artifact.planIds,
        knowledgeReferenceIds: artifact.knowledgeReferenceIds,
      }))),
    };
  }

  knowledgeReferenceCatalog() {
    return {
      references: detached(this.referenceSnapshot.knowledgeReferences.map((reference) => ({
        referenceId: reference.id,
        title: reference.title,
        provider: reference.provider,
        visibility: reference.visibility,
        ref: reference.ref,
        ...(reference.contentHash === undefined ? {} : { contentHash: reference.contentHash }),
        ...(reference.updatedAt === undefined ? {} : { updatedAt: reference.updatedAt }),
        planIds: reference.planIds,
        artifactIds: reference.artifactIds,
      }))),
    };
  }

  scenarioCatalog() {
    return { scenarios: detached(this.snapshot.scenarios) };
  }
}

export default ControlPlaneGateway;
