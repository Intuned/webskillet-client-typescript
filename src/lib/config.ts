/**
 * Default Webskillet API origin. Override with the `WEBSKILLET_API_BASE_URL`
 * environment variable or the `baseUrl` client option (e.g. `http://localhost:3100`
 * when running the `webskillet` web app locally).
 */
export const DEFAULT_BASE_URL = "https://webskillet.ai";

/**
 * Resolve the API base URL: explicit option > env var > default. Trailing
 * slashes are stripped so paths can be concatenated directly.
 */
export function resolveBaseUrl(explicit?: string): string {
  const raw = explicit ?? process.env.WEBSKILLET_API_BASE_URL ?? DEFAULT_BASE_URL;
  return raw.replace(/\/+$/, "");
}
