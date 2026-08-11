import { z } from "zod";
import {
  type AuthSession,
  type AuthSessionRecordInput,
  type AuthSessionRecordResponse,
  type AuthSessionSummary,
  authSessionRecordInputSchema,
  authSessionRecordResponseSchema,
  authSessionSchema,
  authSessionSummarySchema,
  DEFAULT_RUN_MODEL,
  type Run,
  type RunInput,
  type RunProgressEvent,
  type RunStartResponse,
  type RunUpdateInput,
  runInputSchema,
  runProgressEventSchema,
  runSchema,
  runStartResponseSchema,
  runUpdateInputSchema,
  type Skillet,
  skilletSchema,
} from "./contract";
import { WebskilletRunFailedError, WebskilletTimeoutError } from "./errors";
import { request, type WebskilletAuth } from "./http";

const runListSchema = z.array(runSchema);
const runProgressEventListSchema = z.array(runProgressEventSchema);
const skilletListSchema = z.array(skilletSchema);
const authSessionListSchema = z.array(authSessionSummarySchema);

const DEFAULT_POLL_INTERVAL_MS = 5000;
const TERMINAL_STATUSES = new Set<Run["status"]>(["completed", "canceled"]);

export interface WebskilletClientOptions {
  /** Override the API base URL. */
  baseUrl?: string;
}

export interface ListRunsOptions {
  offset?: number;
  limit?: number;
}

export interface RunPollingOptions {
  /** How often to poll for the run. Defaults to 5 seconds. */
  pollIntervalMs?: number;
  /** Stop polling after this duration. By default, polling has no deadline. */
  timeoutMs?: number;
  /**
   * Called with each progress event as the agent reports it, oldest first and
   * each event exactly once. Supplying it makes `run` poll the events endpoint
   * alongside the run status; a throwing callback aborts the run call.
   */
  onProgress?: (event: RunProgressEvent) => void | Promise<void>;
}

export class RunsService {
  constructor(
    private readonly auth: WebskilletAuth,
    private readonly baseUrl?: string
  ) {}

  /** Start a run and return its pending handle. */
  start(input: RunInput): Promise<RunStartResponse> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "POST",
      path: "/api/v1/runs/start",
      body: runInputSchema.parse({ model: DEFAULT_RUN_MODEL, ...input }),
      schema: runStartResponseSchema,
    });
  }

  /** Get the current state of a run. */
  get(id: string): Promise<Run> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: `/api/v1/runs/${encodeURIComponent(id)}`,
      schema: runSchema,
    });
  }

  /** Update run metadata. */
  update(id: string, input: RunUpdateInput): Promise<Run> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "PATCH",
      path: `/api/v1/runs/${encodeURIComponent(id)}`,
      body: runUpdateInputSchema.parse(input),
      schema: runSchema,
    });
  }

  /**
   * Request cancellation of a run and return it as it stands. Cancellation is
   * asynchronous: the run reaches `canceled` some time after this resolves, so
   * poll `get` if you need to observe the terminal state.
   */
  cancel(id: string): Promise<Run> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "POST",
      path: `/api/v1/runs/${encodeURIComponent(id)}/cancel`,
      schema: runSchema,
    });
  }

  /** Get a run's progress events, oldest first. */
  events(id: string): Promise<RunProgressEvent[]> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: `/api/v1/runs/${encodeURIComponent(id)}/events`,
      schema: runProgressEventListSchema,
    });
  }

  /** List recent runs. */
  list(options: ListRunsOptions = {}): Promise<Run[]> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: "/api/v1/runs",
      query: { offset: options.offset, limit: options.limit },
      schema: runListSchema,
    });
  }

  /** Start a run and poll until it completes or is canceled. */
  async run(input: RunInput, options: RunPollingOptions = {}): Promise<Run> {
    const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    const deadline = options.timeoutMs === undefined ? undefined : Date.now() + options.timeoutMs;
    const started = await this.start(input);
    const emitProgress = this.progressEmitter(started.id, options.onProgress);

    while (true) {
      const latest = await this.get(started.id);
      // Drained after the status read, so the events belonging to a run that
      // just finished are reported before `run` returns.
      await emitProgress();
      if (TERMINAL_STATUSES.has(latest.status)) {
        if (latest.status === "completed" && latest.outcome === "failed") {
          throw new WebskilletRunFailedError(started.id, latest.error);
        }
        return latest;
      }
      if (deadline !== undefined && Date.now() >= deadline) {
        throw new WebskilletTimeoutError(started.id, latest.status);
      }

      const sleepMs =
        deadline === undefined ? pollIntervalMs : Math.min(pollIntervalMs, deadline - Date.now());
      await delay(sleepMs);
    }
  }

  /**
   * Returns a drain function that reports events not yet seen. Fetch failures
   * are swallowed — progress reporting must never fail an otherwise fine run —
   * but an error thrown by the caller's handler propagates.
   */
  private progressEmitter(
    id: string,
    onProgress: RunPollingOptions["onProgress"]
  ): () => Promise<void> {
    if (!onProgress) {
      return async () => {};
    }

    const seen = new Set<string>();
    return async () => {
      let events: RunProgressEvent[];
      try {
        events = await this.events(id);
      } catch {
        return;
      }
      for (const event of events) {
        if (!seen.has(event.id)) {
          seen.add(event.id);
          await onProgress(event);
        }
      }
    };
  }
}

export class SkilletsService {
  constructor(
    private readonly auth: WebskilletAuth,
    private readonly baseUrl?: string
  ) {}

  list(): Promise<Skillet[]> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: "/api/v1/skillets",
      schema: skilletListSchema,
    });
  }
}

export class AuthSessionsService {
  constructor(
    private readonly auth: WebskilletAuth,
    private readonly baseUrl?: string
  ) {}

  list(): Promise<AuthSessionSummary[]> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: "/api/v1/authsessions",
      schema: authSessionListSchema,
    });
  }

  get(id: string): Promise<AuthSession> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "GET",
      path: `/api/v1/authsessions/${encodeURIComponent(id)}`,
      schema: authSessionSchema,
    });
  }

  record(input: AuthSessionRecordInput): Promise<AuthSessionRecordResponse> {
    return request({
      auth: this.auth,
      baseUrl: this.baseUrl,
      method: "POST",
      path: "/api/v1/authsessions/record",
      body: authSessionRecordInputSchema.parse(input),
      schema: authSessionRecordResponseSchema,
    });
  }
}

export class WebskilletClient {
  readonly runs: RunsService;
  readonly skillets: SkilletsService;
  readonly authSessions: AuthSessionsService;

  constructor(auth: WebskilletAuth, options: WebskilletClientOptions = {}) {
    this.runs = new RunsService(auth, options.baseUrl);
    this.skillets = new SkilletsService(auth, options.baseUrl);
    this.authSessions = new AuthSessionsService(auth, options.baseUrl);
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
