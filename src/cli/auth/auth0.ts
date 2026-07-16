import crypto from "node:crypto";
import http from "node:http";
import { consola } from "consola";
import ms from "ms";
import open from "open";
import { z } from "zod";
import { CLI_NAME } from "../cliName";
import { AuthError, CLIError } from "../errors";
import {
  AUTH0_AUDIENCE,
  AUTH0_CALLBACK_PORT,
  AUTH0_CLIENT_ID,
  AUTH0_DOMAIN,
  AUTH0_EXT_APP,
  AUTH0_REDIRECT_URI,
} from "./constants";
import {
  type Auth0Credentials,
  clearCredentials,
  loadCredentials,
  saveAuth0Credentials,
} from "./credentialsStore";

// Refresh the access token this long before it actually expires.
const EXPIRES_AT_PADDING_MS = ms("5 minutes");
const LOGIN_TIMEOUT_MS = ms("2 minutes");

const tokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number().gt(0),
  token_type: z.literal("Bearer"),
});

/** Whether browser login has the minimum Auth0 configuration to run. */
export function isAuth0Configured(): boolean {
  return Boolean(AUTH0_DOMAIN && AUTH0_CLIENT_ID);
}

function assertAuth0Configured(): void {
  if (!isAuth0Configured()) {
    throw new AuthError(
      "Browser login is not configured.\n" +
        "Set WEBSKILLET_AUTH0_DOMAIN and WEBSKILLET_AUTH0_CLIENT_ID (and optionally\n" +
        "WEBSKILLET_AUTH0_AUDIENCE), or authenticate with an API key instead."
    );
  }
}

function computeExpiresAt(expiresInSeconds: number): number {
  return Date.now() + expiresInSeconds * 1000 - EXPIRES_AT_PADDING_MS;
}

/**
 * Return a valid Auth0 access token, refreshing it if expired.
 * @throws AuthError if the user is not logged in via browser.
 */
export async function getAuth0AccessToken(): Promise<string> {
  const { auth0 } = await loadCredentials();
  if (!auth0) {
    throw new AuthError(`Not authenticated. Run '${CLI_NAME} auth login' first.`);
  }

  if (Date.now() < auth0.expiresAt) {
    return auth0.accessToken;
  }

  const refreshed = await refresh(auth0.refreshToken);
  await saveAuth0Credentials(refreshed);
  return refreshed.accessToken;
}

async function refresh(refreshToken: string): Promise<Auth0Credentials> {
  assertAuth0Configured();

  const response = await fetch(`https://${AUTH0_DOMAIN}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      client_id: AUTH0_CLIENT_ID,
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    await clearCredentials();
    throw new AuthError(`Session expired. Run '${CLI_NAME} auth login' to re-authenticate.`);
  }

  const parsed = tokenResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AuthError("Invalid token response from Auth0.");
  }

  return {
    accessToken: parsed.data.access_token,
    refreshToken: parsed.data.refresh_token ?? refreshToken,
    expiresAt: computeExpiresAt(parsed.data.expires_in),
  };
}

/**
 * Run the interactive browser PKCE login flow and persist the resulting tokens.
 */
export async function auth0Login(): Promise<void> {
  assertAuth0Configured();

  const { verifier, challenge } = generatePKCE();
  const state = base64URLEncode(crypto.randomBytes(16));

  const tokens = await new Promise<z.infer<typeof tokenResponseSchema>>((resolve, reject) => {
    let loginTimeout: ReturnType<typeof setTimeout> | undefined;
    const server = http.createServer(async (req, res) => {
      let responded = false;
      const finish = (message: string) => {
        // Once the flow has settled, cancel the interaction timeout so it can't
        // later reject a successful login (dropping tokens) or keep the process
        // alive on a dangling timer.
        if (loginTimeout) {
          clearTimeout(loginTimeout);
        }
        if (responded) {
          return;
        }
        responded = true;
        res.setHeader("Content-Type", "text/html");
        res.end(renderCallbackPage(message));
        server.close();
      };

      try {
        const url = new URL(req.url ?? "/", `http://localhost:${AUTH0_CALLBACK_PORT}`);
        if (url.pathname !== "/callback") {
          res.end();
          return;
        }

        const error = url.searchParams.get("error");
        const code = url.searchParams.get("code");
        const returnedState = url.searchParams.get("state");

        if (error) {
          finish("Authentication failed. You can close this tab.");
          reject(new CLIError(url.searchParams.get("error_description") || error));
          return;
        }
        if (returnedState !== state) {
          finish("State mismatch. You can close this tab.");
          reject(new CLIError("Login failed — state mismatch."));
          return;
        }
        if (!code) {
          finish("Authentication failed. You can close this tab.");
          reject(new CLIError("Login failed — no authorization code returned."));
          return;
        }

        const tokenResponse = await fetch(`https://${AUTH0_DOMAIN}/oauth/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            grant_type: "authorization_code",
            client_id: AUTH0_CLIENT_ID,
            code_verifier: verifier,
            code,
            redirect_uri: AUTH0_REDIRECT_URI,
          }),
        });

        // Read as text first so a non-JSON error body doesn't throw unhandled.
        const rawBody = await tokenResponse.text();
        let payload: unknown;
        try {
          payload = JSON.parse(rawBody);
        } catch {
          finish("Authentication failed. You can close this tab.");
          reject(
            new CLIError(
              `Token exchange failed: ${tokenResponse.status} ${tokenResponse.statusText}` +
                (rawBody ? `\n${rawBody.slice(0, 500)}` : "")
            )
          );
          return;
        }

        const parsed = tokenResponseSchema.safeParse(payload);
        if (!parsed.success) {
          finish("Authentication failed. You can close this tab.");
          reject(new CLIError("Invalid token response from Auth0."));
          return;
        }

        finish("Authentication successful! You can close this tab.");
        resolve(parsed.data);
      } catch (caught) {
        // Network failure or any other unexpected error during the callback —
        // settle the promise promptly instead of hanging until the login timeout.
        finish("Authentication failed. You can close this tab.");
        reject(
          caught instanceof CLIError
            ? caught
            : new CLIError(
                `Authentication failed: ${caught instanceof Error ? caught.message : String(caught)}`
              )
        );
      }
    });

    server.on("error", (err) => {
      if (loginTimeout) {
        clearTimeout(loginTimeout);
      }
      const detail =
        (err as NodeJS.ErrnoException).code === "EADDRINUSE"
          ? `port ${AUTH0_CALLBACK_PORT} is already in use — set WEBSKILLET_AUTH0_CALLBACK_PORT to a free port`
          : err.message;
      reject(new CLIError(`Could not start the local login server: ${detail}`));
    });

    server.listen(AUTH0_CALLBACK_PORT, () => {
      const authUrl = new URL(`https://${AUTH0_DOMAIN}/authorize`);
      authUrl.searchParams.set("client_id", AUTH0_CLIENT_ID);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("redirect_uri", AUTH0_REDIRECT_URI);
      authUrl.searchParams.set("scope", "openid profile email offline_access");
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("code_challenge", challenge);
      authUrl.searchParams.set("code_challenge_method", "S256");
      authUrl.searchParams.set("ext-app", AUTH0_EXT_APP);
      if (AUTH0_AUDIENCE) {
        authUrl.searchParams.set("audience", AUTH0_AUDIENCE);
      }

      consola.info("Opening browser for authentication...");
      consola.info(authUrl.toString());
      void open(authUrl.toString());
    });

    loginTimeout = setTimeout(() => {
      server.close();
      reject(new CLIError("Authentication timed out."));
    }, LOGIN_TIMEOUT_MS);
  });

  if (!tokens.refresh_token) {
    throw new AuthError(
      "Auth0 did not return a refresh token. Enable 'offline_access' / refresh token rotation on the CLI application."
    );
  }

  await saveAuth0Credentials({
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: computeExpiresAt(tokens.expires_in),
  });
}

function base64URLEncode(buffer: Buffer): string {
  return buffer.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function generatePKCE(): { verifier: string; challenge: string } {
  const verifier = base64URLEncode(crypto.randomBytes(32));
  const challenge = base64URLEncode(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

function renderCallbackPage(message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Webskillet Login</title></head>
<body>
  <h1>${message}</h1>
  <script>setTimeout(() => window.close(), ${ms("3 seconds")});</script>
</body>
</html>`;
}
