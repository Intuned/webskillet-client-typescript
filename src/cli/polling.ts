import chalk from "chalk";
import ms, { type StringValue } from "ms";
import { WebskilletError } from "../lib/errors";
import { CLIError } from "./errors";

const CHECK_INTERVAL_MS = 3000;
const DISPLAY_UPDATE_MS = 50;
const SPINNER_FRAMES = ["⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇"];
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

  let displayInterval: ReturnType<typeof setInterval> | null = null;
  if (isTTY) {
    displayInterval = setInterval(() => {
      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
      process.stdout.write(`\r${nextFrame()} ${label} ${chalk.dim(`(${elapsedSec}s)`)}`);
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
        if (terminalStatuses.includes(result.status)) {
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
      if (!isTTY) {
        console.log(`${label}... (${(elapsedMs / 1000).toFixed(1)}s)`);
      }
      if (timeoutMs !== undefined && elapsedMs >= timeoutMs) {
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
