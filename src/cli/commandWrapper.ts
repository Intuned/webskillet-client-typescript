import { consola } from "consola";
import { z } from "zod";
import { WebskilletError } from "../lib/errors";
import { AbortedCLIError, CLIError, CLIExitError, CLIValidationError } from "./errors";
import { globals } from "./globals";
import { formatZodError } from "./validation";

/**
 * Wrap a command handler with flag parsing, Zod validation, error handling, and
 * a final `process.exit`.
 *
 * @example
 * const argsSchema = z.tuple([z.string().min(1, "Task is required")]);
 * const optionsSchema = z.object({ json: jsonOutputSchema });
 * command.action(cliCommandWrapper(argsSchema, optionsSchema, async ([task], { json }) => { ... }));
 */
export function cliCommandWrapper<
  TArgs extends z.ZodTuple<any> = z.ZodTuple<any>,
  TOptions extends z.ZodObject<any> = z.ZodObject<any>,
>(
  argsSchema: TArgs | undefined,
  optionsSchema: TOptions | undefined,
  handler: (args: z.infer<TArgs>, options: z.infer<TOptions>) => Promise<void>
) {
  return async (...input: unknown[]) => {
    let exitCode = 0;

    input.pop(); // Drop the Command instance Commander appends last.
    const options = (input.pop() as Record<string, unknown>) || {};
    const args = input;

    try {
      globals.quiet = "quiet" in options ? Boolean(options.quiet) : false;
      const jsonOption = "json" in options ? options.json : false;
      globals.json = typeof jsonOption === "string" ? jsonOption : Boolean(jsonOption);

      const argsResult = (argsSchema ?? z.tuple([])).safeParse(args);
      if (!argsResult.success) {
        throw new CLIValidationError(`Invalid arguments: ${formatZodError(argsResult.error)}`);
      }

      const optionsResult = (optionsSchema ?? z.object({})).safeParse(options);
      if (!optionsResult.success) {
        throw new CLIValidationError(`Invalid options: ${formatZodError(optionsResult.error)}`);
      }

      await handler(argsResult.data as z.infer<TArgs>, optionsResult.data as z.infer<TOptions>);
    } catch (error) {
      exitCode = error instanceof CLIExitError ? error.exitCode : 1;

      if (error instanceof CLIExitError) {
        // Silent — already handled by the thrower.
      } else if (error instanceof AbortedCLIError) {
        consola.info("Aborted.");
      } else if (error instanceof CLIError || error instanceof WebskilletError) {
        consola.error(error.message);
      } else if (error instanceof Error) {
        consola.error(`An error occurred: ${error.message}`);
        consola.debug(error.stack);
      } else {
        consola.error("An unexpected error occurred");
      }
    } finally {
      process.exit(exitCode);
    }
  };
}
