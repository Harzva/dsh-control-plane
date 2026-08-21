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
