import chalk from "chalk";
import ms, { type StringValue } from "ms";
import { WebskilletError } from "../lib/errors";
import { DONE_MARK } from "./display";
import { CLIError } from "./errors";

const CHECK_INTERVAL_MS = 3000;
const DISPLAY_UPDATE_MS = 50;
const SPINNER_FRAMES = ["⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇"];
/** A step that never finished — the run timed out while it was still running. */
const PENDING_MARK = chalk.dim("…");
const DEFAULT_WAIT_MS = 600_000; // 10 minutes
// Tolerate a few transient fetch failures, but give up rather than spinning
// forever when there's no timeout (the default for `run` without `--wait`).
const MAX_CONSECUTIVE_ERRORS = 5;

export interface PollResult<T> {
  timedOut: false;
  data: T;
}
export interface PollTimedOut<T> {
  timedOut: true;
  data?: T;
}
export type PollOutcome<T> = PollResult<T> | PollTimedOut<T>;

export interface PollWithSpinnerOptions {
  intervalMs?: number;
  /**
   * Step messages for the operation, newest last, re-read on every poll. Steps
   * the operation has moved past are printed above the spinner with a check;
   * the newest one becomes the spinner's label, mirroring the run activity list
   * in the web UI. Progress is best-effort — a failure here is ignored.
   */
  getSteps?: () => Promise<string[]>;
}

/**
 * Poll an async operation with an animated spinner until it reaches a terminal
 * status or times out. Returns `{ timedOut: true }` on timeout (does not throw).
 */
export async function pollWithSpinner<T extends { status: string }>(
  label: string,
  getResult: () => Promise<T>,
  timeoutMs: number | undefined,
  terminalStatuses: string[],
  options: PollWithSpinnerOptions = {}
): Promise<PollOutcome<T>> {
  const startTime = Date.now();
  const isTTY = process.stdout.isTTY;
  const intervalMs = options.intervalMs ?? CHECK_INTERVAL_MS;
  let spinnerIndex = 0;
  let lastResult: T | undefined;
  let consecutiveErrors = 0;
  const nextFrame = () => SPINNER_FRAMES[spinnerIndex++ % SPINNER_FRAMES.length];

  // Steps seen so far and how many have already been printed as done. The one
  // in between — the newest step — is whatever the spinner is reporting.
  let steps: string[] = [];
  let printed = 0;
  const currentLabel = () => steps.at(-1) ?? label;
  const printStep = (message: string, mark: string) => {
    if (isTTY) {
      process.stdout.write("\r\x1b[K");
    }
    console.log(`${mark} ${message}`);
  };
  const settleSteps = (upTo: number, mark: string) => {
    for (; printed < upTo; printed++) {
      printStep(steps[printed]!, mark);
    }
  };
  const refreshSteps = async () => {
    if (!options.getSteps) {
      return;
    }
    try {
      steps = await options.getSteps();
    } catch {
      return; // Never fail a poll over decorative output.
    }
    settleSteps(steps.length - 1, DONE_MARK);
  };

  let displayInterval: ReturnType<typeof setInterval> | null = null;
  if (isTTY) {
    displayInterval = setInterval(() => {
      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
      process.stdout.write(`\r${nextFrame()} ${currentLabel()} ${chalk.dim(`(${elapsedSec}s)`)}`);
    }, DISPLAY_UPDATE_MS);
  }

  try {
    while (true) {
      // Fetch before considering the timeout so a `--wait` shorter than the poll
      // interval still observes the current status at least once.
      try {
        const result = await getResult();
        consecutiveErrors = 0;
        lastResult = result;
        // Read after the status so the steps of a run that just finished are
        // printed before this returns.
        await refreshSteps();
        if (terminalStatuses.includes(result.status)) {
          settleSteps(steps.length, DONE_MARK);
          return { timedOut: false, data: result };
        }
      } catch (error) {
        // Surface deterministic failures immediately.
        if (error instanceof CLIError || error instanceof WebskilletError) {
          throw error;
        }
        // Tolerate transient errors (e.g. a network blip), but don't spin forever
        // on a persistent failure when there's no timeout bounding the loop.
        consecutiveErrors += 1;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          const detail = error instanceof Error ? error.message : String(error);
          throw new CLIError(
            `Giving up after ${consecutiveErrors} consecutive errors fetching the run status: ${detail}`
          );
        }
      }

      const elapsedMs = Date.now() - startTime;
      // Without a TTY there's no spinner to convey progress. Step lines already
      // do that, so the heartbeat is only needed when there are none.
      if (!isTTY && !options.getSteps) {
        console.log(`${label}... (${(elapsedMs / 1000).toFixed(1)}s)`);
      }
      if (timeoutMs !== undefined && elapsedMs >= timeoutMs) {
        // The newest step never finished — keep it on screen unchecked.
        settleSteps(steps.length, PENDING_MARK);
        return { timedOut: true, data: lastResult };
      }

      // Wait for the next poll, but never past the deadline so a short wait times
      // out promptly instead of overshooting by a full interval.
      const sleepMs =
        timeoutMs === undefined ? intervalMs : Math.min(intervalMs, timeoutMs - elapsedMs);
      await new Promise((resolve) => setTimeout(resolve, sleepMs));
    }
  } finally {
    if (displayInterval) {
      clearInterval(displayInterval);
    }
    if (isTTY) {
      process.stdout.write("\r\x1b[K");
    }
  }
}

/**
 * Parse a duration string ("5m", "30s", "2h", or a number of milliseconds).
 */
export function parseDurationOption(value: string, optionName: string): number {
  const num = Number(value);
  if (!Number.isNaN(num) && num > 0) {
    return num;
  }
  const parsed = ms(value as StringValue);
  if (parsed !== undefined && parsed > 0) {
    return parsed;
  }
  throw new CLIError(
    `Invalid ${optionName} value: "${value}". Use a duration like "5m", "30s", "2h", or a number in milliseconds.`
  );
}

/**
 * Parse a `--wait` value into milliseconds:
 * - omitted / `false` → `null` (no waiting)
 * - `true` (flag without value) → default 10 minutes
 * - string / numeric → parsed duration
 */
export function parseWaitOption(value: string | boolean | undefined): number | null {
  if (value === undefined || value === false) {
    return null;
  }
  if (value === true) {
    return DEFAULT_WAIT_MS;
  }
  return parseDurationOption(value, "--wait");
}
