import chalk from "chalk";
import { z } from "zod";
import { buildClient } from "../client";
import { CLI_NAME } from "../cliName";
import { cliCommandWrapper } from "../commandWrapper";
import { DONE_MARK, outputJSON, quietLog, withSpinner } from "../display";
import { jsonOption, jsonOutputSchema } from "../schemas";
import { program } from "./command";

const argsSchema = z.tuple([z.string().min(1, "Run ID is required")]);
const optionsSchema = z.object({ json: jsonOutputSchema });

/**
 * Cancel a run.
 */
export const cancelCommand = program
  .command("cancel <web-task-id>")
  .description("Cancel a run")
  .addOption(jsonOption)
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async ([runId]) => {
      const client = await buildClient();

      const result = await withSpinner("Canceling run...", () => client.runs.cancel(runId));

      if (outputJSON(result)) {
        return;
      }

      // Cancellation is asynchronous: unless the run has already settled, it
      // reaches `canceled` shortly after the request is accepted.
      const settled = result.status === "canceled";
      const id = chalk.cyan(result.id);
      quietLog();
      quietLog(
        settled
          ? `${DONE_MARK} Run ${id} is canceled.`
          : `${DONE_MARK} Cancellation requested for run ${id}.`
      );
      if (!settled) {
        quietLog(chalk.dim(`Run '${CLI_NAME} result ${result.id}' to check the final status.`));
      }
    })
  );
