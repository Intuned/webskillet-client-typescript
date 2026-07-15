import chalk from "chalk";
import { consola } from "consola";
import { z } from "zod";
import { buildClient } from "../client";
import { cliCommandWrapper } from "../commandWrapper";
import { displaySectionHeader, outputJSON, withSpinner } from "../display";
import { formatDate } from "../formatting";
import { getRunStatusColor } from "../runs";
import {
  jsonOption,
  jsonOutputSchema,
  paginationOptionsSchema,
  withPaginationOptions,
} from "../schemas";
import { program } from "./command";

const argsSchema = z.tuple([]);
const optionsSchema = paginationOptionsSchema.extend({ json: jsonOutputSchema });

const listCommandBase = program.command("list").description("List recent runs");

/**
 * List recent runs for the authenticated workspace.
 */
export const listCommand = withPaginationOptions(listCommandBase)
  .addOption(jsonOption)
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async (_args, options) => {
      const client = await buildClient();

      const runs = await withSpinner("Fetching runs...", () =>
        client.runs.list({ offset: options.offset, limit: options.limit })
      );

      if (outputJSON(runs)) {
        return;
      }

      if (runs.length === 0) {
        consola.info("No runs found.");
        return;
      }

      console.log();
      displaySectionHeader("Runs");
      console.log();
      for (const run of runs) {
        const statusColor = getRunStatusColor(run.status);
        console.log(
          `${chalk.cyan(run.id)}  ${statusColor(run.status)}  ${chalk.dim(
            formatDate(run.createdAt)
          )}`
        );
      }
    })
  );
