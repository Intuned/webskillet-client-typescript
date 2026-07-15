import type { RunError } from "./contract";

/**
 * Base error for all Webskillet SDK failures.
 */
export class WebskilletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebskilletError";
  }
}

/**
 * Thrown when the Webskillet API responds with a non-2xx status.
 */
export class WebskilletApiError extends WebskilletError {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "WebskilletApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Thrown when credentials are missing or rejected (401/403).
 */
export class WebskilletAuthError extends WebskilletError {
  constructor(message: string) {
    super(message);
    this.name = "WebskilletAuthError";
  }
}

/**
 * Thrown by `runs.run` when a run completes with `outcome: "failed"`.
 */
export class WebskilletRunFailedError extends WebskilletError {
  readonly runId: string;
  readonly runError: RunError | undefined;

  constructor(runId: string, runError: RunError | undefined) {
    super(`Run "${runId}" failed${runError?.message ? `: ${runError.message}` : ""}`);
    this.name = "WebskilletRunFailedError";
    this.runId = runId;
    this.runError = runError;
  }
}

/**
 * Thrown when a run does not reach a terminal status in time.
 */
export class WebskilletTimeoutError extends WebskilletError {
  readonly runId: string;
  readonly lastStatus: string | undefined;

  constructor(runId: string, lastStatus: string | undefined) {
    super(
      `Run "${runId}" did not finish before the timeout` +
        (lastStatus ? ` (last status: ${lastStatus})` : "")
    );
    this.name = "WebskilletTimeoutError";
    this.runId = runId;
    this.lastStatus = lastStatus;
  }
}
