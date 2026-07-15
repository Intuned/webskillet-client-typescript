/**
 * `webskillet/client-sdk` — the public Webskillet TypeScript client SDK.
 *
 * @example
 * import { WebskilletClient } from "webskillet/client-sdk";
 *
 * const client = new WebskilletClient({ apiKey: process.env.WEBSKILLET_API_KEY! });
 * const result = await client.runs.run({ task: "Extract the title of example.com" });
 */

// Client + request types (the shared request core)
export {
  AuthSessionsService,
  type ListRunsOptions,
  type RunPollingOptions,
  RunsService,
  SkilletsService,
  WebskilletClient,
  type WebskilletClientOptions,
} from "../lib/client";
export { DEFAULT_BASE_URL } from "../lib/config";
// Public API contract types and schemas.
export * from "../lib/contract";
// Errors
export {
  WebskilletApiError,
  WebskilletAuthError,
  WebskilletError,
  WebskilletRunFailedError,
  WebskilletTimeoutError,
} from "../lib/errors";
export type { WebskilletAuth } from "../lib/http";
