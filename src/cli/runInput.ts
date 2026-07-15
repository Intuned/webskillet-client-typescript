import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { RunInput } from "../lib/contract";
import { CLIError } from "./errors";

export const runModelOptionSchema = z
  .enum(["haiku", "sonnet", "opus", "gpt-5.6-luna"])
  .optional();

/** Raw CLI options for composing a run input. */
export const runInputOptionsSchema = z.object({
  startUrl: z.string().url().optional(),
  parameters: z.string().optional(),
  outputSchema: z.string().optional(),
  skilletId: z.string().optional(),
  model: runModelOptionSchema,
});

export type RunInputOptions = z.infer<typeof runInputOptionsSchema>;

/** Build a validated run input from the task and CLI options. */
export async function buildRunInput(task: string, options: RunInputOptions): Promise<RunInput> {
  const input: RunInput = { task };

  if (options.startUrl) {
    input.startUrl = options.startUrl;
  }
  if (options.skilletId) {
    input.skilletId = options.skilletId;
  }
  if (options.model) {
    input.model = options.model;
  }
  if (options.parameters) {
    input.parameters = await parseJsonObjectOption(
      options.parameters,
      "--parameters must be a JSON object or a path to a JSON file containing an object"
    );
  }
  if (options.outputSchema) {
    input.outputSchema = await parseJsonObjectOption(
      options.outputSchema,
      "--output-schema must be a JSON object or a path to a JSON file containing a JSON Schema object"
    );
  }

  return input;
}

async function parseJsonObjectOption(
  value: string,
  errorMessage: string
): Promise<Record<string, unknown>> {
  const parsed = await parseJsonOption(value, errorMessage);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new CLIError(errorMessage);
  }
  return parsed as Record<string, unknown>;
}

async function parseJsonOption(value: string, errorMessage: string): Promise<unknown> {
  let fileContents: string | undefined;
  try {
    fileContents = await readFile(value, "utf8");
  } catch {
    fileContents = undefined;
  }

  if (fileContents !== undefined) {
    try {
      return JSON.parse(fileContents);
    } catch (error) {
      throw new CLIError(
        `${errorMessage}\nFailed to parse JSON file: ${value}\n${
          error instanceof Error ? error.message : "Invalid JSON"
        }`
      );
    }
  }

  try {
    return JSON.parse(value);
  } catch {
    throw new CLIError(errorMessage);
  }
}
