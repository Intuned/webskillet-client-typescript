#!/usr/bin/env node
// Load .env from the working directory before any module reads process.env
// (auth/constants.ts captures env vars at import time).
import "dotenv/config";
import { CommanderError } from "commander";
import { program } from "./src/cli/commands";
import { CLIExitError } from "./src/cli/errors";

// Prevent Commander from calling process.exit directly (for --help, --version,
// unknown commands); it throws CommanderError, which we map to an exit code.
program.exitOverride();

try {
  await program.parseAsync(process.argv);
} catch (error) {
  if (error instanceof CLIExitError) {
    process.exit(error.exitCode);
  }
  if (error instanceof CommanderError) {
    process.exit(error.exitCode);
  }
  throw error;
}
