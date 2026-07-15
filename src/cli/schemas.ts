import { type Command, Option } from "commander";
import { z } from "zod";

/** Maximum number of items to return (coerced, positive, default 20). */
export const limitSchema = z.coerce
  .number()
  .positive("--limit must be a positive number")
  .default(20);

/** Number of items to skip (coerced, non-negative, default 0). */
export const offsetSchema = z.coerce
  .number()
  .nonnegative("--offset must be a non-negative number")
  .default(0);

/**
 * `--json` flag: `false` (omitted), `true` (`--json`), or a filename string
 * (`--json <file>`).
 */
export const jsonOutputSchema = z.union([z.string(), z.boolean()]).default(false);

export const paginationOptionsSchema = z.object({
  limit: limitSchema,
  offset: offsetSchema,
});

/**
 * Shared `--json` option instance, added to commands via `.addOption(jsonOption)`.
 */
export const jsonOption = new Option(
  "--json [filename]",
  "Output as JSON; if a filename is provided, write the results to that file"
).default(false);

/** Add `--limit` / `--offset` pagination options. */
export function withPaginationOptions<T extends Command>(command: T): T {
  return command
    .option("-l, --limit <number>", "Maximum number of items to return", "20")
    .option("-o, --offset <number>", "Number of items to skip", "0") as T;
}
