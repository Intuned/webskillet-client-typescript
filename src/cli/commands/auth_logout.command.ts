import { consola } from "consola";
import { authManager } from "../auth";
import { API_KEY_ENV_VAR } from "../auth/constants";
import { cliCommandWrapper } from "../commandWrapper";
import { authCommand } from "./auth.command";

/**
 * auth logout - Clear stored Webskillet credentials.
 */
export const authLogoutCommand = authCommand
  .command("logout")
  .description("Log out of Webskillet")
  .action(
    cliCommandWrapper(undefined, undefined, async () => {
      await authManager.logout();

      if (authManager.isUsingEnvApiKey()) {
        consola.warn(
          `${API_KEY_ENV_VAR} is still set; you remain authenticated via the environment variable.\n` +
            `Unset ${API_KEY_ENV_VAR} to fully log out.`
        );
        consola.info("Stored credentials have been cleared.");
        return;
      }

      consola.success("Logged out. Stored credentials cleared.");
    })
  );
