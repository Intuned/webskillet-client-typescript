import chalk from "chalk";
import { z } from "zod";
import { buildClient } from "../client";
import { CLI_NAME } from "../cliName";
import { cliCommandWrapper } from "../commandWrapper";
import { displaySectionHeader, outputJSON, withSpinner } from "../display";
import { buildRunInput, runInputOptionsSchema } from "../runInput";
import { jsonOption, jsonOutputSchema } from "../schemas";
import { program } from "./command";

const argsSchema = z.tuple([z.string().min(1, "Task is required")]);
const optionsSchema = runInputOptionsSchema.extend({ json: jsonOutputSchema });

/**
 * Start a run.
 */
export const startCommand = program
  .command("start <task>")
  .description("Start a run")
  .option("--start-url <url>", "URL the agent should start from")
  .option("--parameters <json-or-file>", "Free-form parameters as JSON string or JSON file path")
  .option(
    "--output-schema <json-or-file>",
    "Expected output JSON Schema as JSON string or file path"
  )
  .option("--skillet-id <id>", "Reuse a saved skillet")
  .option("--model <model>", "Model to use: gpt-5.6-luna (default), haiku, sonnet, or opus")
  .addOption(jsonOption)
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async ([task], options) => {
      const client = await buildClient();
      const input = await buildRunInput(task, options);

      const result = await withSpinner("Starting run...", () => client.runs.start(input));

      if (outputJSON(result)) {
        return;
      }

      console.log();
      displaySectionHeader("Run started");
      console.log();
      console.log(`${chalk.dim("Run ID:")} ${chalk.cyan(result.id)}`);
      console.log(`${chalk.dim("Status:")}      ${chalk.yellow(result.status)}`);
      console.log();
      console.log(chalk.dim(`Run '${CLI_NAME} result ${result.id}' to check status.`));
    })
  );
