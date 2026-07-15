import { WebskilletClient } from "../lib/client";
import { authManager } from "./auth";

/**
 * Build a `WebskilletClient` using the CLI's active authentication.
 * The base URL is resolved from `WEBSKILLET_API_BASE_URL` (or the default).
 */
export async function buildClient(): Promise<WebskilletClient> {
  const auth = await authManager.getAuthForClient();
  return new WebskilletClient(auth);
}
