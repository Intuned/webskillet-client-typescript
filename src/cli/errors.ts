/**
 * Base CLI error. Its message is shown to the user without a stack trace.
 */
export class CLIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CLIError";
  }
}

/**
 * Thrown when the user aborts an interactive prompt.
 */
export class AbortedCLIError extends CLIError {
  constructor() {
    super("Aborted");
    this.name = "AbortedCLIError";
  }
}

/**
 * Thrown when command input validation (Zod) fails.
 */
export class CLIValidationError extends CLIError {
  constructor(message: string) {
    super(message);
    this.name = "CLIValidationError";
  }
}

/**
 * Thrown when authentication is missing or fails.
 */
export class AuthError extends CLIError {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Thrown instead of calling `process.exit` directly, so the entry point can
 * exit with a specific code after cleanup. Caught in `index.ts`.
 */
export class CLIExitError extends Error {
  readonly exitCode: number;

  constructor(exitCode: number) {
    super(`CLI exiting with code ${exitCode}`);
    this.name = "CLIExitError";
    this.exitCode = exitCode;
  }
}
