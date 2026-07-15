# webskillet

TypeScript client SDK and CLI for Webskillet runs.

- Client SDK: `import { WebskilletClient } from "webskillet/client-sdk"`.
- CLI: `webskillet <command>`.

The OpenAPI contract generates the Zod schemas used by both surfaces:

```text
openapi.yaml → src/lib/generated/webTaskSchemas.ts → SDK and CLI
```

## Install

```bash
npx webskillet <command>
npm install webskillet
```

## Client SDK

```ts
import { WebskilletClient } from "webskillet/client-sdk";

const client = new WebskilletClient(
  { apiKey: process.env.WEBSKILLET_API_KEY! },
  { baseUrl: process.env.WEBSKILLET_API_BASE_URL }
);

const result = await client.runs.run(
  {
    task: "Extract the title of example.com",
    startUrl: "https://example.com",
    skilletId: "example-title",
  },
  { timeoutMs: 30 * 60_000 }
);

console.log(result.status, result.status === "completed" ? result.result : undefined);
```

Manage the lifecycle directly when you need custom polling:

```ts
const { id } = await client.runs.start({ task: "Extract the page title" });
const current = await client.runs.get(id);
const updated = await client.runs.update(id, { title: "Example page title" });
const recent = await client.runs.list({ limit: 20 });
```

`runs.run()` polls until the run is `completed` or `canceled`. It has no default
deadline. Pass `timeoutMs` to stop waiting after a fixed duration. A completed
run with `outcome: "failed"` throws `WebskilletRunFailedError`.

The client also exposes the other v1 resources:

```ts
const skillets = await client.skillets.list();

const sessions = await client.authSessions.list();
const session = await client.authSessions.get(sessions[0].id);
const recording = await client.authSessions.record({
  name: "GitHub",
  startUrl: "https://github.com/login",
});
```

Authentication accepts `{ apiKey }`, sent as `x-api-key`, or an async
`{ getAccessToken }` callback, sent as a bearer token.

## CLI

```bash
webskillet auth login
webskillet auth logout

webskillet start "Extract the title" --start-url https://example.com
webskillet start "Extract the title" --skillet-id example-title
webskillet result <run-id>
webskillet run "Extract the title" --wait 5m
webskillet list --limit 20
```

Add `--json` to return machine-readable output. `run` waits indefinitely unless
you pass `--wait`. A timeout or failed run exits with a nonzero status.

## Configuration

| Variable | Purpose |
| --- | --- |
| `WEBSKILLET_API_KEY` | API key used by the SDK and CLI. |
| `WEBSKILLET_API_BASE_URL` | API origin override. |
| `WEBSKILLET_AUTH0_DOMAIN`, `WEBSKILLET_AUTH0_CLIENT_ID`, `WEBSKILLET_AUTH0_AUDIENCE` | Auth0 settings for browser login. |
| `WEBSKILLET_SETTINGS_PATH` | Credentials directory override. |

## Develop

```bash
npm run schemas:generate
npm run typecheck
npm run check
npm test
npm run build
```

Update `openapi.yaml` before regenerating the schemas. Don't edit generated
schemas directly.
