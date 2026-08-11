import { describe, expect, test, vi } from "vitest";
import { pollWithSpinner } from "../src/cli/polling";

/** Collect what the poller writes to stdout via `console.log`. */
function captureLog(): { lines: () => string[]; restore: () => void } {
  const lines: string[] = [];
  const spy = vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
    lines.push(args.join(" "));
  });
  return { lines: () => lines, restore: () => spy.mockRestore() };
}

describe("pollWithSpinner", () => {
  test("returns on the first poll without waiting a full interval when already terminal", async () => {
    let calls = 0;
    // A huge interval would hang the test if the loop slept before its first fetch.
    const outcome = await pollWithSpinner(
      "task",
      async () => {
        calls += 1;
        return { status: "completed" };
      },
      undefined,
      ["completed"],
      { intervalMs: 1_000_000 }
    );

    expect(calls).toBe(1);
    expect(outcome.timedOut).toBe(false);
    if (!outcome.timedOut) {
      expect(outcome.data.status).toBe("completed");
    }
  });

  test("fetches at least once even when the wait is shorter than the poll interval", async () => {
    let calls = 0;
    const outcome = await pollWithSpinner(
      "task",
      async () => {
        calls += 1;
        return { status: "pending" };
      },
      5, // 5ms wait, far shorter than the interval below
      ["completed"],
      { intervalMs: 10_000 }
    );

    expect(outcome.timedOut).toBe(true);
    expect(calls).toBeGreaterThanOrEqual(1);
  });

  test("checks off steps the run has moved past and each one only once", async () => {
    const steps = [["opened the site"], ["opened the site", "extracted the table"]];
    const log = captureLog();
    let calls = 0;

    try {
      await pollWithSpinner(
        "task",
        async () => {
          calls += 1;
          return { status: calls < 3 ? "pending" : "completed" };
        },
        undefined,
        ["completed"],
        { intervalMs: 1, getSteps: async () => steps[Math.min(calls, steps.length) - 1]! }
      );
    } finally {
      log.restore();
    }

    // The newest step stays on the spinner until something follows it or the
    // run ends, so both land exactly once and in order.
    expect(log.lines().map((line) => line.replace(/^\S+ /, ""))).toEqual([
      "opened the site",
      "extracted the table",
    ]);
  });

  test("leaves the step that was still running unchecked on timeout", async () => {
    const log = captureLog();

    try {
      await pollWithSpinner("task", async () => ({ status: "pending" }), 5, ["completed"], {
        intervalMs: 10_000,
        getSteps: async () => ["still working"],
      });
    } finally {
      log.restore();
    }

    expect(log.lines()).toEqual([expect.stringContaining("still working")]);
    expect(log.lines()[0]).not.toContain("✔");
  });

  test("keeps polling when the step source fails", async () => {
    const log = captureLog();
    let calls = 0;

    try {
      const outcome = await pollWithSpinner(
        "task",
        async () => {
          calls += 1;
          return { status: calls < 2 ? "pending" : "completed" };
        },
        undefined,
        ["completed"],
        {
          intervalMs: 1,
          getSteps: async () => {
            throw new Error("events endpoint down");
          },
        }
      );
      expect(outcome.timedOut).toBe(false);
    } finally {
      log.restore();
    }

    expect(calls).toBe(2);
    expect(log.lines()).toEqual([]);
  });

  test("gives up after repeated non-deterministic errors instead of polling forever", async () => {
    let calls = 0;
    // No timeout + a persistent network-style error would spin forever without
    // the consecutive-error cap.
    await expect(
      pollWithSpinner(
        "task",
        async () => {
          calls += 1;
          throw new Error("network down");
        },
        undefined,
        ["completed"],
        { intervalMs: 1 }
      )
    ).rejects.toThrow(/consecutive errors/);
    expect(calls).toBe(5);
  });
});
