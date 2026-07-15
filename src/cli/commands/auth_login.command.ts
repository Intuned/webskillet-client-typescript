import chalk from "chalk";
import { consola } from "consola";
import { authManager, isAuth0Configured } from "../auth";
import { API_KEY_ENV_VAR } from "../auth/constants";
import { cliCommandWrapper } from "../commandWrapper";
import { AbortedCLIError } from "../errors";
import { authCommand } from "./auth.command";

const BROWSER_CHOICE = "Login with browser (recommended)";
const API_KEY_CHOICE = "Enter API key manually";

/**
 * auth login - Authenticate with Webskillet (browser or API key).
 */
export const authLoginCommand = authCommand
  .command("login")
  .description("Authenticate with Webskillet")
  .action(
    cliCommandWrapper(undefined, undefined, async () => {
      if (authManager.isUsingEnvApiKey()) {
        consola.info(
          `${API_KEY_ENV_VAR} is set and will be used for authentication. Login has no effect.`
        );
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
        await authManager.loginWithBrowser();
        consola.success("Successfully logged in!");
        return;
      }

      if (choice === API_KEY_CHOICE) {
        await promptForApiKey();
        return;
      }

      throw new AbortedCLIError();
    })
  );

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
