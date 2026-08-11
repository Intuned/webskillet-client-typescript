import { writeFileSync } from "node:fs";
import chalk from "chalk";
import { consola } from "consola";
import ora from "ora";
import { globals } from "./globals";

/** Marks something the run has finished, matching the check in the web UI. */
export const DONE_MARK = chalk.green("✔");

/**
 * Print a bold section header with an underline. Suppressed in quiet mode.
 */
export function displaySectionHeader(title: string, width = 60): void {
  if (globals.quiet) {
    return;
  }
  console.log(chalk.bold.white(title));
  console.log(chalk.dim("━".repeat(width)));
}

/**
 * Run an async function with a spinner. Skips the spinner in quiet mode and
 * always stops it (even on error).
 */
export async function withSpinner<T>(message: string, fn: () => Promise<T>): Promise<T> {
  if (globals.quiet) {
    return await fn();
  }

  const spinner = ora(message).start();
  try {
    return await fn();
  } finally {
    spinner.stop();
  }
}

/**
 * Record `data` for output and, when `--json` is set, print it to stdout (or
 * write it to the file passed to `--json <file>`).
 *
 * @returns true if `--json` was requested (enables the early-return pattern).
 */
export function outputJSON(data: unknown): boolean {
  globals.jsonOutput = data;

  if (!globals.json) {
    return false;
  }

  const json = JSON.stringify(data, null, 2);
  if (typeof globals.json === "string") {
    writeFileSync(globals.json, `${json}\n`);
    if (!globals.quiet) {
      consola.success(`Results written to the file: ${chalk.cyan(globals.json)}`);
    }
  } else {
    console.log(json);
  }
  return true;
}

/**
 * `console.log` that is silenced in quiet mode.
 */
export function quietLog(...args: unknown[]): void {
  if (!globals.quiet) {
    console.log(...args);
  }
}
