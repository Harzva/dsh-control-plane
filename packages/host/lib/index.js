import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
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
}).readonly();

const configSchema = z.object({
  runtimes: z.array(runtimeSchema).max(64).default([]),
  sessions: z.array(sessionSchema).max(256).default([]),
  plans: z.array(planSchema).max(256).default([]),
}).default({});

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
  }

  runtimeCatalog() {
    return { runtimes: detached(this.snapshot.runtimes) };
  }

  sessionBoard() {
    return { sessions: detached(this.snapshot.sessions) };
  }

  planPanel() {
    return { plans: detached(this.snapshot.plans) };
  }
}

export default ControlPlaneGateway;
