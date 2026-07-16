import chalk from "chalk";
import { consola } from "consola";
import { z } from "zod";
import { authManager, isAuth0Configured } from "../auth";
import { API_KEY_ENV_VAR } from "../auth/constants";
import { cliCommandWrapper } from "../commandWrapper";
import { AbortedCLIError, AuthError, CLIValidationError } from "../errors";
import { authCommand } from "./auth.command";

const BROWSER_CHOICE = "Login with browser (recommended)";
const API_KEY_CHOICE = "Enter API key manually";

const argsSchema = z.tuple([]);
const optionsSchema = z.object({
  browser: z.boolean().default(false),
  apiKey: z.string().trim().min(1, "--api-key must not be empty").optional(),
});

/**
 * auth login - Authenticate with Webskillet (browser or API key).
 *
 * Non-interactive usage: `--browser` or `--api-key <key>` skip
 * the prompt entirely. When stdin is not a TTY and no flag is given, the
 * browser flow starts automatically instead of prompting.
 */
export const authLoginCommand = authCommand
  .command("login")
  .description("Authenticate with Webskillet")
  .option("--browser", "Start the browser login flow without prompting")
  .option("--api-key <key>", "Save the given API key without prompting")
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async (_args, options) => {
      if (options.browser && options.apiKey) {
        throw new CLIValidationError("--browser and --api-key cannot be combined.");
      }

      if (authManager.isUsingEnvApiKey()) {
        consola.info(
          `${API_KEY_ENV_VAR} is set and will be used for authentication. Login has no effect.`
        );
        return;
      }

      if (options.apiKey) {
        await authManager.loginWithApiKey(options.apiKey);
        consola.success("API key saved.");
        return;
      }

      if (options.browser) {
        await loginWithBrowser();
        return;
      }

      // Non-interactive terminals (agents, CI) can't answer a select prompt —
      // default to the browser flow instead of hanging.
      if (!process.stdin.isTTY) {
        consola.info("Non-interactive terminal detected — starting browser login.");
        consola.info(
          chalk.dim(`Tip: use --api-key <key> or set ${API_KEY_ENV_VAR} for fully headless auth.`)
        );
        await loginWithBrowser();
        return;
      }

      console.log();
      console.log(`  ${chalk.bold("🔥 webskillet cli")}`);
      console.log(`  ${chalk.dim("Run browser tasks from your terminal")}`);
      console.log();
      console.log("  Welcome! To get started, authenticate with your Webskillet account.");
      console.log();
      console.log(
        chalk.dim(`  Tip: you can also set the ${API_KEY_ENV_VAR} environment variable.`)
      );
      console.log();

      const choice = await consola.prompt("How would you like to authenticate?", {
        type: "select",
        options: [BROWSER_CHOICE, API_KEY_CHOICE],
        initial: BROWSER_CHOICE,
      });

      if (choice === BROWSER_CHOICE) {
        if (!isAuth0Configured()) {
          consola.warn("Browser login is not configured. Falling back to API key entry.");
          await promptForApiKey();
          return;
        }
        await loginWithBrowser();
        return;
      }

      if (choice === API_KEY_CHOICE) {
        await promptForApiKey();
        return;
      }

      throw new AbortedCLIError();
    })
  );

async function loginWithBrowser(): Promise<void> {
  if (!isAuth0Configured()) {
    throw new AuthError(
      `Browser login is not configured. Use --api-key <key> or set ${API_KEY_ENV_VAR} instead.`
    );
  }
  await authManager.loginWithBrowser();
  consola.success("Successfully logged in!");
}

async function promptForApiKey(): Promise<void> {
  const apiKey = await consola.prompt("Enter your Webskillet API key", {
    type: "text",
  });
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    throw new AbortedCLIError();
  }
  await authManager.loginWithApiKey(apiKey);
  consola.success("API key saved.");
}
