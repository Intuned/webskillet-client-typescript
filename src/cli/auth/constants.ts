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
// Webskillet's Auth0 tenant. These must point at a native/CLI Auth0 application
// (PKCE, with the localhost callback below registered) — distinct from the
// web-app client. The API-key path works without any of these set.

export const AUTH0_DOMAIN = process.env.WEBSKILLET_AUTH0_DOMAIN ?? "";
export const AUTH0_CLIENT_ID = process.env.WEBSKILLET_AUTH0_CLIENT_ID ?? "";
export const AUTH0_AUDIENCE = process.env.WEBSKILLET_AUTH0_AUDIENCE ?? "";
// Default callback port; override with WEBSKILLET_AUTH0_CALLBACK_PORT. Must match
// a localhost callback URL registered on the Auth0 CLI application.
export const AUTH0_CALLBACK_PORT = Number(process.env.WEBSKILLET_AUTH0_CALLBACK_PORT ?? "8085");
export const AUTH0_REDIRECT_URI = `http://localhost:${AUTH0_CALLBACK_PORT}/callback`;
