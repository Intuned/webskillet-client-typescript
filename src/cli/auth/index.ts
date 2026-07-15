import { consola } from "consola";
import type { WebskilletAuth } from "../../lib/http";
import { CLI_NAME } from "../cliName";
import { AuthError } from "../errors";
import { auth0Login, getAuth0AccessToken, isAuth0Configured } from "./auth0";
import { API_KEY_ENV_VAR } from "./constants";
import { clearCredentials, loadCredentials, saveApiKey } from "./credentialsStore";

export { isAuth0Configured };

export type AuthMethod = "env-api-key" | "stored-api-key" | "auth0" | "none";

/**
 * Resolves how the CLI authenticates, in priority order:
 *   1. `WEBSKILLET_API_KEY` env var
 *   2. a stored API key (`auth login` → manual entry)
 *   3. stored browser-login (Auth0) tokens
 */
class AuthManager {
  /** Whether an API key is provided via environment variable. */
  isUsingEnvApiKey(): boolean {
    return Boolean(process.env[API_KEY_ENV_VAR]);
  }

  /** Determine the currently active auth method. */
  async getActiveMethod(): Promise<AuthMethod> {
    if (this.isUsingEnvApiKey()) {
      return "env-api-key";
    }
    const credentials = await loadCredentials();
    if (credentials.apiKey) {
      return "stored-api-key";
    }
    if (credentials.auth0) {
      return "auth0";
    }
    return "none";
  }

  /** True if the CLI has usable credentials. */
  async isAuthenticated(): Promise<boolean> {
    const method = await this.getActiveMethod();
    if (method === "auth0") {
      try {
        await getAuth0AccessToken();
        return true;
      } catch (error) {
        // An expired/revoked session (AuthError) means "not authenticated". A
        // transient failure (e.g. network) shouldn't be silently reported as
        // logged out — surface it so the user can tell the difference.
        if (!(error instanceof AuthError)) {
          consola.warn(
            `Could not verify your session: ${error instanceof Error ? error.message : String(error)}`
          );
        }
        return false;
      }
    }
    return method !== "none";
  }

  /**
   * Build the auth object for `WebskilletClient`.
   * @throws AuthError if not authenticated.
   */
  async getAuthForClient(): Promise<WebskilletAuth> {
    const envKey = process.env[API_KEY_ENV_VAR];
    if (envKey) {
      return { apiKey: envKey };
    }

    const credentials = await loadCredentials();
    if (credentials.apiKey) {
      return { apiKey: credentials.apiKey };
    }
    if (credentials.auth0) {
      return { getAccessToken: () => getAuth0AccessToken() };
    }

    throw new AuthError(`Not authenticated. Run '${CLI_NAME} auth login' first.`);
  }

  /** Store an API key entered interactively. */
  async loginWithApiKey(apiKey: string): Promise<void> {
    await saveApiKey(apiKey.trim());
  }

  /** Run the interactive browser login flow. */
  async loginWithBrowser(): Promise<void> {
    await auth0Login();
  }

  /** Clear stored credentials. Does not affect the env var. */
  async logout(): Promise<void> {
    await clearCredentials();
  }
}

export const authManager = new AuthManager();
