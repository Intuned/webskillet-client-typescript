import type { z } from "zod";
import { resolveBaseUrl } from "./config";
import { WebskilletApiError, WebskilletAuthError, WebskilletError } from "./errors";

/**
 * How the client authenticates each request:
 * - `{ apiKey }`     → sent as the `x-api-key` header (client SDK default).
 * - `{ getAccessToken }` → sent as `Authorization: Bearer <token>` (CLI browser login).
 *
 * Both are accepted by the Webskillet API, which resolves the workspace
 * server-side, so callers never pass a workspace id.
 */
export type WebskilletAuth = { apiKey: string } | { getAccessToken: () => Promise<string> };

const MAX_BODY_CHARS = 2000;

// Finite per-request timeout so a stalled connection can't hang forever (Node's
// fetch has no default timeout). The polling deadlines only bound the gaps
// between requests, not a single in-flight one.
const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;

async function resolveAuthHeaders(auth: WebskilletAuth): Promise<Record<string, string>> {
  if ("apiKey" in auth) {
    if (!auth.apiKey) {
      throw new WebskilletAuthError("Missing API key.");
    }
    return { "x-api-key": auth.apiKey };
  }

  const token = await auth.getAccessToken();
  if (!token) {
    throw new WebskilletAuthError("Missing access token.");
  }
  return { Authorization: `Bearer ${token}` };
}

export interface RequestOptions<T> {
  auth: WebskilletAuth;
  baseUrl?: string;
  method: "GET" | "POST" | "PATCH";
  path: string;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  schema: z.ZodType<T>;
  /** Per-request timeout in ms. Defaults to 60s. */
  timeoutMs?: number;
}

/**
 * Shared request layer for both the SDK and the CLI: injects auth headers,
 * maps non-2xx responses to typed errors, and validates the body against a
 * Zod schema before returning. On a schema mismatch the thrown error includes
 * the validation issues and the raw response body so failures are diagnosable.
 */
export async function request<T>(opts: RequestOptions<T>): Promise<T> {
  const url = new URL(`${resolveBaseUrl(opts.baseUrl)}${opts.path}`);
  if (opts.query) {
    for (const [key, value] of Object.entries(opts.query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(await resolveAuthHeaders(opts.auth)),
  };

  const timeoutMs = opts.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  let response: Response;
  try {
    response = await fetch(url, {
      method: opts.method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof WebskilletError) {
      throw error;
    }
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    const reason = timedOut ? `timed out after ${timeoutMs}ms` : describeError(error);
    throw new WebskilletError(
      `Webskillet API request failed for ${opts.method} ${opts.path}: ${reason}`
    );
  }

  const rawBody = await response.text();
  const data = parseJsonSafe(rawBody);

  if (!response.ok) {
    const message = formatApiError(response, data, rawBody);
    if (response.status === 401 || response.status === 403) {
      throw new WebskilletAuthError(message);
    }
    throw new WebskilletApiError(message, response.status, data ?? rawBody);
  }

  const parsed = opts.schema.safeParse(data);
  if (!parsed.success) {
    throw new WebskilletApiError(
      `Unexpected response from Webskillet API for ${opts.method} ${opts.path} (HTTP ${response.status}).\n` +
        `Validation issues:\n${formatZodIssues(parsed.error)}\n` +
        `Response body: ${truncate(rawBody)}`,
      response.status,
      data ?? rawBody
    );
  }

  return parsed.data;
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.cause instanceof Error
      ? `${error.message} (${error.cause.message})`
      : error.message;
  }
  return String(error);
}

function parseJsonSafe(text: string): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function truncate(text: string, max = MAX_BODY_CHARS): string {
  return text.length <= max ? text : `${text.slice(0, max)}… (${text.length - max} more chars)`;
}

function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
}

function formatApiError(response: Response, body: unknown, rawBody: string): string {
  let detail = "";
  if (body && typeof body === "object") {
    const typed = body as { error?: unknown; message?: unknown };
    if (typeof typed.error === "string") {
      detail = typed.error;
    } else if (typeof typed.message === "string") {
      detail = typed.message;
    }
  }
  if (!detail && rawBody) {
    detail = truncate(rawBody);
  }

  const base = `Webskillet API request failed: ${response.status} ${response.statusText}`;
  return detail ? `${base}\n${detail}` : base;
}
