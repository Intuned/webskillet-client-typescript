import os from "node:os";
import path from "node:path";

/**
 * Directory where the CLI stores credentials. Override with `WEBSKILLET_SETTINGS_PATH`.
 */
export const SETTINGS_DIR =
  process.env.WEBSKILLET_SETTINGS_PATH ?? path.join(os.homedir(), ".webskillet");

export const CREDENTIALS_FILE = path.join(SETTINGS_DIR, "credentials.json");

/**
 * Environment variable holding a Webskillet API key. When set it takes
 * precedence over any stored credentials.
 */
export const API_KEY_ENV_VAR = "WEBSKILLET_API_KEY";

// ─── Auth0 (browser login) configuration ─────────────────────────────────────
// Defaults to the production Auth0 application the webskillet web app uses
// (see .github/assets/webskillet-env.yml). The application must allow the PKCE
// flow and have the localhost callback below registered. For the dev tenant,
// override via env vars (domain excalimeet-dev.us.auth0.com, client
// BtPbEvKEpbjkknGc9qpUeZL2StSPBxo7, audience https://excalimeet-dev.com).

export const AUTH0_DOMAIN = process.env.WEBSKILLET_AUTH0_DOMAIN ?? "auth.intuned.io";
export const AUTH0_CLIENT_ID =
  process.env.WEBSKILLET_AUTH0_CLIENT_ID ?? "1OtNBNAgHpCKZschJGjIxOYAgf1BWW65";
export const AUTH0_AUDIENCE = process.env.WEBSKILLET_AUTH0_AUDIENCE ?? "https://excalimeet.com";
// Read by the custom Auth0 login page (apps/web/login_page.html) via
// config.extraParams to swap logo/background/copy to the WebSkillet theme.
export const AUTH0_EXT_APP = "webskillet";
// Default callback port; override with WEBSKILLET_AUTH0_CALLBACK_PORT. Must match
// a localhost callback URL registered on the Auth0 CLI application.
export const AUTH0_CALLBACK_PORT = Number(process.env.WEBSKILLET_AUTH0_CALLBACK_PORT ?? "8085");
export const AUTH0_REDIRECT_URI = `http://localhost:${AUTH0_CALLBACK_PORT}/callback`;
