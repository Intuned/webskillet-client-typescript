import { defineConfig } from "tsup";

// Two build outputs into dist/:
//   1. The `webskillet/client-sdk` export (dual ESM/CJS + .d.ts), with `zod`
//      left external so the consumer provides it.
//   2. The `webskillet` CLI as a single Node ESM bundle (`dist/cli.js`), so it
//      runs via `webskillet` / `npx webskillet`. esbuild preserves the
//      `#!/usr/bin/env node` shebang from index.ts. Runtime deps stay external
//      and resolve from node_modules at runtime.
const RUNTIME_DEPS = ["zod", "chalk", "commander", "consola", "dotenv", "ms", "open", "ora"];

export default defineConfig([
  {
    entry: { "client-sdk": "src/client-sdk/index.ts" },
    format: ["esm", "cjs"],
    dts: true,
    clean: true,
    sourcemap: false,
    external: ["zod"],
  },
  {
    entry: { cli: "index.ts" },
    format: ["esm"],
    sourcemap: false,
    external: RUNTIME_DEPS,
  },
]);
