#!/usr/bin/env bash
# Puts LemmaScript and Velvet beside this repository, at the exact commits the proofs were checked with.
set -euo pipefail
cd "$(dirname "$0")/.."

fetch() {
  local folder="../$1" url="$2" commit="$3"
  [ -d "$folder" ] || git clone --quiet "$url" "$folder"
  if [ "$(git -C "$folder" rev-parse HEAD)" != "$commit" ]; then
    git -C "$folder" fetch --quiet origin
    git -C "$folder" checkout --quiet "$commit"
  fi
}

fetch LemmaScript https://github.com/midspiral/LemmaScript.git f31fa767f68049e5cb4acf63ed36495923703bf6
fetch velvet https://github.com/namin/velvet.git 449872393731a9877eafbcfaa92bf5d4dd9f3371

(cd ../LemmaScript && npm ci --silent --ignore-scripts && npm run --silent build && lake exe cache get)
