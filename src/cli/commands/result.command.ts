import { z } from "zod";
import { buildClient } from "../client";
import { cliCommandWrapper } from "../commandWrapper";
import { outputJSON, withSpinner } from "../display";
import { displayRun } from "../runs";
import { jsonOption, jsonOutputSchema } from "../schemas";
import { program } from "./command";

const argsSchema = z.tuple([z.string().min(1, "Run ID is required")]);
const optionsSchema = z.object({ json: jsonOutputSchema });

/**
 * Get a run's status and result.
 */
export const resultCommand = program
  .command("result <web-task-id>")
  .description("Get run status and result")
  .addOption(jsonOption)
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async ([runId]) => {
      const client = await buildClient();

      const result = await withSpinner("Fetching run...", () => client.runs.get(runId));

      if (outputJSON(result)) {
        return;
      }

      displayRun(result);
    })
  );
