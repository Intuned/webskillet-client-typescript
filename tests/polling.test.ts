import { describe, expect, test } from "vitest";
import { pollWithSpinner } from "../src/cli/polling";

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
