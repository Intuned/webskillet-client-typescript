import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { consola } from "consola";
import { z } from "zod";
import { CREDENTIALS_FILE, SETTINGS_DIR } from "./constants";

const auth0CredentialsSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  /** Epoch milliseconds when the access token should be considered expired. */
  expiresAt: z.number(),
});
export type Auth0Credentials = z.infer<typeof auth0CredentialsSchema>;

/**
 * The on-disk credentials shape. Exactly one method is active at a time —
 * logging in with one clears the other.
 */
const credentialsSchema = z.object({
  apiKey: z.string().optional(),
  auth0: auth0CredentialsSchema.optional(),
});
export type Credentials = z.infer<typeof credentialsSchema>;

/**
 * Load stored credentials, returning `{}` when none are stored. A missing file
 * (`ENOENT`) is the normal logged-out case; any other read error, malformed
 * JSON, or schema mismatch is surfaced as a warning before falling back to `{}`,
 * so a permission or corruption problem isn't silently reported as "logged out".
 */
export async function loadCredentials(): Promise<Credentials> {
  let text: string;
  try {
    text = await readFile(CREDENTIALS_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      consola.warn(
        `Could not read credentials at ${CREDENTIALS_FILE}: ${errorMessage(error)}. Treating as logged out.`
      );
    }
    return {};
  }

  try {
    const parsed = credentialsSchema.safeParse(JSON.parse(text));
    if (parsed.success) {
      return parsed.data;
    }
    consola.warn(
      `Credentials at ${CREDENTIALS_FILE} are unreadable or outdated; ignoring. Re-authenticate.`
    );
  } catch {
    consola.warn(
      `Credentials file at ${CREDENTIALS_FILE} is corrupted; ignoring. Re-authenticate.`
    );
  }
  return {};
}

/** Persist an API key, clearing any stored browser-login tokens. */
export async function saveApiKey(apiKey: string): Promise<void> {
  await persist({ apiKey });
}

/** Persist browser-login tokens, clearing any stored API key. */
export async function saveAuth0Credentials(auth0: Auth0Credentials): Promise<void> {
  await persist({ auth0 });
}

/** Remove all stored credentials. */
export async function clearCredentials(): Promise<void> {
  await rm(CREDENTIALS_FILE, { force: true });
}

async function persist(credentials: Credentials): Promise<void> {
  await mkdir(SETTINGS_DIR, { recursive: true, mode: 0o700 });
  await chmod(SETTINGS_DIR, 0o700).catch((error) => warnNotProtected(SETTINGS_DIR, error));
  await writeFile(CREDENTIALS_FILE, `${JSON.stringify(credentials, null, 2)}\n`, { mode: 0o600 });
  await chmod(CREDENTIALS_FILE, 0o600).catch((error) => warnNotProtected(CREDENTIALS_FILE, error));
}

function warnNotProtected(target: string, error: unknown): void {
  consola.warn(`Could not restrict permissions on ${target}: ${errorMessage(error)}`);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
