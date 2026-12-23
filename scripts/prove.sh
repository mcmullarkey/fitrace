#!/usr/bin/env bash
# Regenerates the Lean from the TypeScript, fails if the committed copy was stale, and checks every proof.
set -euo pipefail
cd "$(dirname "$0")/.."

generated=(src/core/position.types.lean src/core/position.def.lean)
before="$(cat "${generated[@]}")"
node ../LemmaScript/tools/dist/lsc.js gen --backend=lean src/core/position.ts
if [ "$before" != "$(cat "${generated[@]}")" ]; then
  echo "The committed Lean did not match position.ts. It has been regenerated: review and commit it." >&2
  exit 1
fi

lake build Core
