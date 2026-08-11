// Generated from openapi.yaml by scripts/generate-schemas.sh — do not edit by hand.

import { z } from "zod";

const WebTaskModel = z.enum(["haiku", "sonnet", "opus", "gpt-5.6-luna"]);
const RunInput = z.object({
  task: z.string(),
  startUrl: z.string().url().optional(),
  parameters: z.object({}).partial().passthrough().optional(),
  outputSchema: z.unknown().optional(),
  skilletId: z.string().optional(),
  model: WebTaskModel.optional(),
  proxy: z.string().url().optional(),
  auth: z.string().optional(),
});
const RunStartResponse = z
  .object({ id: z.string(), status: z.literal("pending") })
  .passthrough();
const RunPending = z
  .object({
    id: z.string(),
    createdAt: z.string().datetime({ offset: true }),
    title: z.string().optional(),
    model: WebTaskModel.optional(),
    input: RunInput.optional(),
    status: z.literal("pending"),
  })
  .passthrough();
const RunStarted = z
  .object({
    id: z.string(),
    createdAt: z.string().datetime({ offset: true }),
    title: z.string().optional(),
    model: WebTaskModel.optional(),
    input: RunInput.optional(),
    status: z.literal("started"),
    startedAt: z.string().datetime({ offset: true }),
  })
  .passthrough();
const RunSkillet = z
  .object({
    id: z.string(),
    used: z.boolean(),
    created: z.boolean(),
    updated: z.boolean(),
    revisionId: z.string(),
    revisionTimestamp: z.string().datetime({ offset: true }),
    variantPrompt: z.string().optional(),
    variantParameters: z.object({}).partial().passthrough().optional(),
    variantSummary: z.string().optional(),
    description: z.string().optional(),
  })
  .passthrough();
const RunComputeCost = z
  .object({ unit: z.literal("hours"), amount: z.number().gte(0) })
  .passthrough();
const RunCost = z
  .object({ aiUsd: z.number().gte(0), compute: RunComputeCost })
  .partial()
  .passthrough();
const RunError = z
  .object({
    code: z.enum([
      "workspace-rate-limited",
      "unauthenticated",
      "no-ai-credits-left",
      "internal-error",
      "timeout",
      "rejected",
      "auth-session-expired",
    ]),
    message: z.string(),
    details: z.unknown().optional(),
  })
  .passthrough();
const RunCompleted = z
  .object({
    id: z.string(),
    createdAt: z.string().datetime({ offset: true }),
    title: z.string().optional(),
    model: WebTaskModel.optional(),
    input: RunInput.optional(),
    status: z.literal("completed"),
    outcome: z.enum(["success", "failed"]),
    startedAt: z.union([z.string(), z.null()]),
    completedAt: z.string().datetime({ offset: true }),
    skillet: RunSkillet.optional(),
    cost: RunCost,
    result: z.unknown().optional(),
    error: RunError.optional(),
  })
  .passthrough();
const RunCancelReason = z
  .object({ code: z.literal("user-canceled"), message: z.string() })
  .passthrough();
const RunCanceled = z
  .object({
    id: z.string(),
    createdAt: z.string().datetime({ offset: true }),
    title: z.string().optional(),
    model: WebTaskModel.optional(),
    input: RunInput.optional(),
    status: z.literal("canceled"),
    startedAt: z.union([z.string(), z.null()]),
    completedAt: z.string().datetime({ offset: true }),
    cost: RunCost,
    reason: RunCancelReason,
  })
  .passthrough();
const Run = z.discriminatedUnion("status", [
  RunPending,
  RunStarted,
  RunCompleted,
  RunCanceled,
]);
const RunUpdateInput = z.object({ title: z.string().min(1).max(80) });
const RunProgressEvent = z
  .object({
    id: z.string(),
    message: z.string(),
    screenshot: z.string().url().optional(),
    createdAt: z.string().datetime({ offset: true }),
  })
  .passthrough();
const offset = z.union([z.number(), z.null()]).optional();
const Skillet = z
  .object({
    id: z.string(),
    description: z.union([z.string(), z.null()]),
    revisionId: z.union([z.string(), z.null()]),
    revisionTimestamp: z.string().datetime({ offset: true }),
  })
  .passthrough();
const AuthSessionSummary = z
  .object({
    id: z.string(),
    name: z.union([z.string(), z.null()]),
    state: z.string(),
    startUrl: z.union([z.string(), z.null()]),
    createdAt: z.string().datetime({ offset: true }),
  })
  .passthrough();
const AuthSession = AuthSessionSummary.and(
  z
    .object({
      proxy: z.union([z.string(), z.null()]),
      finishUrl: z.union([z.string(), z.null()]),
      updatedAt: z.string().datetime({ offset: true }),
    })
    .passthrough()
);
const AuthSessionRecordInput = z
  .object({
    id: z.string(),
    name: z.string(),
    proxy: z.string(),
    startUrl: z.string().url(),
    finishUrl: z.string().url(),
  })
  .partial();
const AuthSessionRecordResponse = z
  .object({ url: z.string().url(), recordingSessionId: z.string() })
  .passthrough();

export const schemas = {
  WebTaskModel,
  RunInput,
  RunStartResponse,
  RunPending,
  RunStarted,
  RunSkillet,
  RunComputeCost,
  RunCost,
  RunError,
  RunCompleted,
  RunCancelReason,
  RunCanceled,
  Run,
  RunUpdateInput,
  RunProgressEvent,
  offset,
  Skillet,
  AuthSessionSummary,
  AuthSession,
  AuthSessionRecordInput,
  AuthSessionRecordResponse,
};

