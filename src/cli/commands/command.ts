import { Command } from "commander";
import packageJson from "../../../package.json";
import { CLI_NAME } from "../cliName";

/**
 * Root CLI program. Commands register themselves on this instance.
 */
export const program = new Command();

program
  .name(CLI_NAME)
  .description("Run browser tasks from the terminal")
  .version(packageJson.version || "0.1.0")
  .enablePositionalOptions(true);
