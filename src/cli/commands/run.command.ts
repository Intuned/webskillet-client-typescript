import chalk from "chalk";
import { z } from "zod";
import { buildClient } from "../client";
import { CLI_NAME } from "../cliName";
import { cliCommandWrapper } from "../commandWrapper";
import { displaySectionHeader, outputJSON, withSpinner } from "../display";
import { CLIError, CLIExitError } from "../errors";
import { globals } from "../globals";
import { parseWaitOption, pollWithSpinner } from "../polling";
import { buildRunInput, runInputOptionsSchema } from "../runInput";
import { displayRun, formatRunError } from "../runs";
import { jsonOption, jsonOutputSchema } from "../schemas";
import { program } from "./command";

const RUN_CHECK_INTERVAL_MS = 5000;

const argsSchema = z.tuple([z.string().min(1, "Task is required")]);
const optionsSchema = runInputOptionsSchema.extend({
  json: jsonOutputSchema,
  wait: z.union([z.string(), z.boolean()]).optional(),
});

/**
 * Start a run and wait for the terminal result.
 */
export const runCommand = program
  .command("run <task>")
  .description("Start a run and wait for the result")
  .option("--start-url <url>", "URL the agent should start from")
  .option("--parameters <json-or-file>", "Free-form parameters as JSON string or JSON file path")
  .option(
    "--output-schema <json-or-file>",
    "Expected output JSON Schema as JSON string or file path"
  )
  .option("--skillet-id <id>", "Reuse a saved skillet")
  .option("--model <model>", "Model to use: gpt-5.6-luna (default), haiku, sonnet, or opus")
  .addOption(jsonOption)
  .option(
    "--wait [duration]",
    "Stop waiting after a duration (e.g. 30s, 10m, 2h). Default: wait indefinitely"
  )
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async ([task], options) => {
      const client = await buildClient();
      const input = await buildRunInput(task, options);
      const waitMs = parseRunWaitOption(options.wait);

      const started = await withSpinner("Starting run...", () => client.runs.start(input));

      // Step lines are chatter on stdout: they would corrupt `--json` output
      // and have no business showing up under `--quiet`.
      const showSteps = !globals.json && !globals.quiet;

      const outcome = await pollWithSpinner(
        `Waiting for run "${chalk.cyan(started.id)}"`,
        () => client.runs.get(started.id),
        waitMs,
        ["completed", "canceled"],
        {
          intervalMs: RUN_CHECK_INTERVAL_MS,
          getSteps: showSteps
            ? async () => (await client.runs.events(started.id)).map((event) => event.message)
            : undefined,
        }
      );

      if (outcome.timedOut) {
        const timedOutResult = {
          id: started.id,
          status: outcome.data?.status ?? started.status,
          timedOut: true,
          ...(outcome.data ? { lastResult: outcome.data } : {}),
        };

        if (outputJSON(timedOutResult)) {
          // The run never reached a terminal status—exit non-zero so callers
          // can distinguish a timeout from a completed run.
          throw new CLIExitError(1);
        }

        console.log();
        displaySectionHeader("Run timeout");
        console.log();
        console.log(`${chalk.dim("Run ID:")} ${chalk.cyan(started.id)}`);
        console.log(`${chalk.dim("Status:")}      ${chalk.yellow(timedOutResult.status)}`);
        console.log();
        console.log(chalk.dim(`Run '${CLI_NAME} result ${started.id}' to check status.`));
        throw new CLIExitError(1);
      }

      const result = outcome.data;
      if (outputJSON(result)) {
        if (result.status === "completed" && result.outcome === "failed") {
          throw new CLIExitError(1);
        }
        return;
      }

      displayRun(result);

      if (result.status === "completed" && result.outcome === "failed") {
        throw new CLIError(`Run failed.\n${formatRunError(result.error)}`);
      }
    })
  );

function parseRunWaitOption(value: string | boolean | undefined): number | undefined {
  if (value === undefined || value === false) {
    return undefined;
  }
  return parseWaitOption(value) ?? undefined;
}
