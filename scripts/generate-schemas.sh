#!/usr/bin/env bash
# Regenerate src/lib/generated/webTaskSchemas.ts from openapi.yaml (the API
# contract). openapi-zod-client emits the Zod schemas plus a Zodios client; we
# keep only the schemas (this SDK has its own request layer). contract.ts exports
# them with inferred types. Do not hand-edit the generated file.
set -euo pipefail
cd "$(dirname "$0")/.."

TMP="$(mktemp)"
# Pinned exact version so the output is deterministic (the CI drift check
# regenerates this file and fails on any diff).
npx -y openapi-zod-client@1.18.3 openapi.yaml -o "$TMP" --export-schemas >/dev/null
mkdir -p src/lib/generated

{
  echo "// Generated from openapi.yaml by scripts/generate-schemas.sh — do not edit by hand."
  echo
  # Keep the zod import + schema consts + the \`schemas\` export; drop the Zodios
  # import (line 1) and everything from the endpoints/client onward.
  awk 'NR==1 && /@zodios\/core/ { next } /^const endpoints = makeApi/ { exit } { print }' "$TMP"
} > src/lib/generated/webTaskSchemas.ts

rm -f "$TMP"
echo "Wrote src/lib/generated/webTaskSchemas.ts"
