import { program } from "./command";

/**
 * Parent command for authentication operations.
 */
export const authCommand = program
  .command("auth")
  .description("Manage authentication (login, logout)");
