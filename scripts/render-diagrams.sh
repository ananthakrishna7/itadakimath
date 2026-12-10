#!/usr/bin/env bash
# Render every Mermaid source (*.mmd) under a directory to a sibling PNG.
# Usage: scripts/render-diagrams.sh [dir] [--check]
#   --check  render into a temp dir only (CI): fails on any Mermaid parse error, writes nothing.
set -euo pipefail

DIR="${1:-docs/diagrams}"
CHECK="${2:-}"
MMDC_VERSION="11.4.2"

cfg="$(mktemp -d "${TMPDIR:-/tmp}/render-diagrams.XXXXXX")"
[[ -n "$cfg" && -d "$cfg" ]] || { echo "mktemp failed" >&2; exit 1; }
trap 'rm -rf -- "${cfg:?}"' EXIT

chrome_mac="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if [[ -z "${PUPPETEER_EXECUTABLE_PATH:-}" && -x "$chrome_mac" ]]; then
  export PUPPETEER_EXECUTABLE_PATH="$chrome_mac"
fi
if [[ -n "${PUPPETEER_EXECUTABLE_PATH:-}" ]]; then
  printf '{"executablePath":"%s","args":["--no-sandbox"]}' "$PUPPETEER_EXECUTABLE_PATH" > "$cfg/puppeteer.json"
else
  printf '{"args":["--no-sandbox"]}' > "$cfg/puppeteer.json"
fi
printf '{"theme":"neutral","themeVariables":{"fontFamily":"Helvetica, Arial, sans-serif"},"er":{"layoutDirection":"TB"}}' > "$cfg/mermaid.json"

count=0
while IFS= read -r -d '' src; do
  if [[ "$CHECK" == "--check" ]]; then
    out="$cfg/$(basename "${src%.mmd}").png"
  else
    out="${src%.mmd}.png"
  fi
  echo "→ $src"
  npx -y "@mermaid-js/mermaid-cli@${MMDC_VERSION}" \
    -p "$cfg/puppeteer.json" -c "$cfg/mermaid.json" \
    -i "$src" -o "$out" -b white -s 2 -w 2400 -q
  count=$((count + 1))
done < <(find "$DIR" -name '*.mmd' -print0 | sort -z)

echo "Rendered $count diagram(s) from $DIR"
