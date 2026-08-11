import { afterEach, describe, expect, test, vi } from "vitest";
import { WebskilletClient } from "../src/lib/client";
import {
  WebskilletApiError,
  WebskilletAuthError,
  WebskilletRunFailedError,
  WebskilletTimeoutError,
} from "../src/lib/errors";

const BASE = "http://localhost:3100";
const CREATED_AT = "2026-07-13T08:14:22.417Z";
const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

interface Captured {
  url: string;
  method: string | undefined;
  headers: Record<string, string>;
  body: unknown;
}

function stubFetch(body: unknown, status = 200): { captured: () => Captured | undefined } {
  let captured: Captured | undefined;
  globalThis.fetch = vi.fn(async (input: URL, init?: RequestInit) => {
    captured = {
      url: input.toString(),
      method: init?.method,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    };
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  }) as unknown as typeof fetch;
  return { captured: () => captured };
}

function pending(id = "ru_1") {
  return { id, status: "pending", createdAt: CREATED_AT };
}

function completed(id = "ru_1", outcome: "success" | "failed" = "success") {
  return {
    id,
    status: "completed",
    outcome,
    createdAt: CREATED_AT,
    startedAt: "2026-07-13T08:14:24.031Z",
    completedAt: "2026-07-13T08:14:48.692Z",
    cost: {},
    ...(outcome === "failed"
      ? { error: { code: "rejected", message: "Could not open the page." } }
      : {}),
  };
}

describe("WebskilletClient", () => {
  test("runs.start uses the v1 route and RunInput fields", async () => {
    const { captured } = stubFetch({ id: "ru_1", status: "pending" });
    const client = new WebskilletClient({ apiKey: "key_123" }, { baseUrl: BASE });

    const result = await client.runs.start({ task: "extract title", skilletId: "news" });

    expect(result).toEqual({ id: "ru_1", status: "pending" });
    expect(captured()).toMatchObject({
      url: `${BASE}/api/v1/runs/start`,
      method: "POST",
      body: { task: "extract title", skilletId: "news" },
    });
    expect(captured()?.headers["x-api-key"]).toBe("key_123");
  });

  test("runs.get parses direct results and skillet metadata", async () => {
    const { captured } = stubFetch({
      ...completed(),
      result: { name: "Andorra" },
      skillet: {
        id: "countries",
        used: false,
        created: true,
        updated: false,
        revisionId: "ru_1",
        revisionTimestamp: "2026-07-13T08:14:48.692Z",
      },
    });
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });

    const result = await client.runs.get("ru_1");

    expect(captured()?.url).toBe(`${BASE}/api/v1/runs/ru_1`);
    expect(result.status).toBe("completed");
    if (result.status === "completed") {
      expect(result.result).toEqual({ name: "Andorra" });
      expect(result.skillet?.id).toBe("countries");
    }
  });

  test("runs.update and list use the contract routes", async () => {
    const update = stubFetch({ ...pending(), title: "Country lookup" });
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });
    await client.runs.update("ru_1", { title: "Country lookup" });
    expect(update.captured()).toMatchObject({
      url: `${BASE}/api/v1/runs/ru_1`,
      method: "PATCH",
      body: { title: "Country lookup" },
    });

    const list = stubFetch([pending()]);
    const result = await client.runs.list({ offset: 5, limit: 10 });
    expect(result).toHaveLength(1);
    expect(list.captured()?.url).toBe(`${BASE}/api/v1/runs?offset=5&limit=10`);
  });

  test("runs.cancel posts to the cancel route and returns the run", async () => {
    const { captured } = stubFetch({
      ...pending(),
      status: "started",
      startedAt: "2026-07-13T08:14:24.031Z",
    });
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });

    const result = await client.runs.cancel("ru_1");

    expect(captured()).toMatchObject({
      url: `${BASE}/api/v1/runs/ru_1/cancel`,
      method: "POST",
    });
    // Cancellation is asynchronous, so the run it returns is not yet terminal.
    expect(result.status).toBe("started");
  });

  test("runs.events validates progress events", async () => {
    const { captured } = stubFetch([
      {
        id: "ev_1",
        message: "Opened example.com",
        screenshot: "https://cdn.example.com/ev_1.png",
        createdAt: CREATED_AT,
      },
    ]);
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });

    const events = await client.runs.events("ru_1");

    expect(captured()?.url).toBe(`${BASE}/api/v1/runs/ru_1/events`);
    expect(events[0]?.message).toBe("Opened example.com");
  });

  test("runs.run reports each progress event once", async () => {
    const events = [
      { id: "ev_1", message: "Opened example.com", createdAt: CREATED_AT },
      { id: "ev_2", message: "Extracted the table", createdAt: CREATED_AT },
    ];
    // start, then two runs of the poll loop — each a status fetch followed by
    // an events fetch. `ev_1` comes back in both, so it must be reported once.
    const bodies: unknown[] = [pending(), pending(), events.slice(0, 1), completed(), events];
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      const body = bodies[Math.min(calls, bodies.length - 1)];
      calls += 1;
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });
    const seen: string[] = [];
    await client.runs.run(
      { task: "x" },
      {
        pollIntervalMs: 1,
        onProgress: (event) => {
          seen.push(event.message);
        },
      }
    );

    expect(seen).toEqual(["Opened example.com", "Extracted the table"]);
  });

  test("skillets.list validates skillet summaries", async () => {
    const { captured } = stubFetch([
      {
        id: "countries",
        description: null,
        revisionId: null,
        revisionTimestamp: "2026-07-13T08:14:48.692Z",
      },
    ]);
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });

    const skillets = await client.skillets.list();

    expect(skillets[0]?.revisionId).toBeNull();
    expect(captured()?.url).toBe(`${BASE}/api/v1/skillets`);
  });

  test("authSessions supports list, get, and record", async () => {
    const summary = {
      id: "auth_1",
      name: "GitHub",
      state: "ready",
      startUrl: "https://github.com/login",
      createdAt: CREATED_AT,
    };
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });

    stubFetch([summary]);
    expect(await client.authSessions.list()).toEqual([summary]);

    stubFetch({ ...summary, proxy: null, finishUrl: null, updatedAt: CREATED_AT });
    expect((await client.authSessions.get("auth_1")).id).toBe("auth_1");

    const record = stubFetch({
      url: "https://example.com/record/auth_1",
      recordingSessionId: "recording_1",
    });
    const recorded = await client.authSessions.record({
      name: "GitHub",
      startUrl: "https://github.com/login",
    });
    expect(recorded.recordingSessionId).toBe("recording_1");
    expect(record.captured()).toMatchObject({
      url: `${BASE}/api/v1/authsessions/record`,
      method: "POST",
      body: { name: "GitHub", startUrl: "https://github.com/login" },
    });
  });

  test("uses Authorization: Bearer when given an access token getter", async () => {
    const { captured } = stubFetch({ id: "ru_1", status: "pending" });
    const client = new WebskilletClient(
      { getAccessToken: async () => "tok_abc" },
      { baseUrl: BASE }
    );

    await client.runs.start({ task: "x" });

    expect(captured()?.headers.Authorization).toBe("Bearer tok_abc");
    expect(captured()?.headers["x-api-key"]).toBeUndefined();
  });

  test("maps API errors", async () => {
    stubFetch({ message: "nope" }, 401);
    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });
    await expect(client.runs.get("ru_1")).rejects.toBeInstanceOf(WebskilletAuthError);

    stubFetch({ error: "boom" }, 500);
    const error: unknown = await client.runs.get("ru_1").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(WebskilletApiError);
    expect((error as WebskilletApiError).status).toBe(500);
  });

  test("runs.run polls immediately and returns a terminal run", async () => {
    const responses: unknown[] = [
      { id: "ru_1", status: "pending" },
      {
        id: "ru_1",
        status: "canceled",
        createdAt: CREATED_AT,
        startedAt: null,
        completedAt: "2026-07-13T08:14:48.692Z",
        cost: {},
        reason: { code: "user-canceled", message: "Canceled by the user." },
      },
    ];
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      const body = responses[Math.min(calls, responses.length - 1)];
      calls += 1;
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });
    const result = await client.runs.run({ task: "x" }, { pollIntervalMs: 1_000_000 });

    expect(result.status).toBe("canceled");
    expect(calls).toBe(2);
  });

  test("runs.run raises structured failure and timeout errors", async () => {
    let responses: unknown[] = [{ id: "ru_1", status: "pending" }, completed("ru_1", "failed")];
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify(responses.shift()), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
    ) as unknown as typeof fetch;

    const client = new WebskilletClient({ apiKey: "k" }, { baseUrl: BASE });
    const failure = await client.runs.run({ task: "x" }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(WebskilletRunFailedError);
    expect((failure as WebskilletRunFailedError).runId).toBe("ru_1");

    responses = [{ id: "ru_2", status: "pending" }, pending("ru_2")];
    await expect(
      client.runs.run({ task: "x" }, { timeoutMs: 0, pollIntervalMs: 1 })
    ).rejects.toBeInstanceOf(WebskilletTimeoutError);
  });
});
