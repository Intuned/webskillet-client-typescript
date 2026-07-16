import { consola } from "consola";
import { z } from "zod";
import { type AuthMethod, authManager } from "../auth";
import { API_KEY_ENV_VAR } from "../auth/constants";
import { CLI_NAME } from "../cliName";
import { cliCommandWrapper } from "../commandWrapper";
import { outputJSON } from "../display";
import { CLIExitError } from "../errors";
import { jsonOption, jsonOutputSchema } from "../schemas";
import { authCommand } from "./auth.command";

const argsSchema = z.tuple([]);
const optionsSchema = z.object({ json: jsonOutputSchema });

const METHOD_LABELS: Record<AuthMethod, string> = {
  "env-api-key": `${API_KEY_ENV_VAR} environment variable`,
  "stored-api-key": "stored API key",
  auth0: "browser login",
  none: "none",
};

/**
 * auth status - Report whether the CLI is authenticated and how.
 * Exits with a nonzero status when not authenticated, so scripts and agents
 * can gate on it.
 */
export const authStatusCommand = authCommand
  .command("status")
  .description("Show authentication status (exits nonzero when not authenticated)")
  .addOption(jsonOption)
  .action(
    cliCommandWrapper(argsSchema, optionsSchema, async () => {
      const method = await authManager.getActiveMethod();
      const authenticated = await authManager.isAuthenticated();

      if (!outputJSON({ authenticated, method })) {
        if (authenticated) {
          consola.success(`Authenticated via ${METHOD_LABELS[method]}.`);
        } else {
          consola.warn(`Not authenticated. Run '${CLI_NAME} auth login' to log in.`);
        }
      }

      if (!authenticated) {
        throw new CLIExitError(1);
      }
    })
  );
