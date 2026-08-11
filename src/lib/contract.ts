// Public schemas and inferred types derived from the generated OpenAPI contract.
import type { z } from "zod";
import { schemas } from "./generated/webTaskSchemas";

export const webTaskModelSchema = schemas.WebTaskModel;
export type WebTaskModel = z.infer<typeof webTaskModelSchema>;

/** Model used when a run input doesn't specify one. Mirrors the server default. */
export const DEFAULT_RUN_MODEL: WebTaskModel = "gpt-5.6-luna";

export const runInputSchema = schemas.RunInput;
export type RunInput = z.infer<typeof runInputSchema>;

export const runStartResponseSchema = schemas.RunStartResponse;
export type RunStartResponse = z.infer<typeof runStartResponseSchema>;

export const runPendingSchema = schemas.RunPending;
export type RunPending = z.infer<typeof runPendingSchema>;

export const runStartedSchema = schemas.RunStarted;
export type RunStarted = z.infer<typeof runStartedSchema>;

export const runSkilletSchema = schemas.RunSkillet;
export type RunSkillet = z.infer<typeof runSkilletSchema>;

export const runComputeCostSchema = schemas.RunComputeCost;
export type RunComputeCost = z.infer<typeof runComputeCostSchema>;

export const runCostSchema = schemas.RunCost;
export type RunCost = z.infer<typeof runCostSchema>;

export const runErrorSchema = schemas.RunError;
export type RunError = z.infer<typeof runErrorSchema>;

export const runCompletedSchema = schemas.RunCompleted;
export type RunCompleted = z.infer<typeof runCompletedSchema>;

export const runCancelReasonSchema = schemas.RunCancelReason;
export type RunCancelReason = z.infer<typeof runCancelReasonSchema>;

export const runCanceledSchema = schemas.RunCanceled;
export type RunCanceled = z.infer<typeof runCanceledSchema>;

export const runProgressEventSchema = schemas.RunProgressEvent;
export type RunProgressEvent = z.infer<typeof runProgressEventSchema>;

export const runSchema = schemas.Run;
export type Run = z.infer<typeof runSchema>;

export const runUpdateInputSchema = schemas.RunUpdateInput;
export type RunUpdateInput = z.infer<typeof runUpdateInputSchema>;

export const skilletSchema = schemas.Skillet;
export type Skillet = z.infer<typeof skilletSchema>;

export const authSessionSummarySchema = schemas.AuthSessionSummary;
export type AuthSessionSummary = z.infer<typeof authSessionSummarySchema>;

export const authSessionSchema = schemas.AuthSession;
export type AuthSession = z.infer<typeof authSessionSchema>;

export const authSessionRecordInputSchema = schemas.AuthSessionRecordInput;
export type AuthSessionRecordInput = z.infer<typeof authSessionRecordInputSchema>;

export const authSessionRecordResponseSchema = schemas.AuthSessionRecordResponse;
export type AuthSessionRecordResponse = z.infer<typeof authSessionRecordResponseSchema>;
