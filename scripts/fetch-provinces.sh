#!/usr/bin/env bash
# Downloads the Chronas province shapes, simplifies them, writes public/provinces.json
# (topojson), then builds public/rulers.json with who held each province in each snapshot
# year. Output is committed so a clone just works and the app never calls the API.
#
# Chronas data is CC BY-SA 4.0 (https://chronas.org) — see README.md.
set -euo pipefail

SRC="https://api.chronas.org/v1/metadata/provinces"
OUT="$(cd "$(dirname "$0")/.." && pwd)/public"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ province shapes"
curl -fsSL "$SRC" -o "$TMP/raw.json"
# The API wraps the FeatureCollection in a metadata document.
python3 -c "import json,sys; json.dump(json.load(open('$TMP/raw.json'))['data'], open('$TMP/provinces.geojson','w'))"

npx -y mapshaper -i "$TMP/provinces.geojson" \
  -simplify 10% keep-shapes \
  -filter-fields name \
  -o format=topojson "$OUT/provinces.json" >/dev/null

"$(dirname "$0")/fit-coast.sh" "$OUT/provinces.json"
node "$(dirname "$0")/build-rulers.mjs"
node "$(dirname "$0")/correct-rulers.mjs"
echo "done → $OUT/provinces.json, $OUT/rulers.json"
