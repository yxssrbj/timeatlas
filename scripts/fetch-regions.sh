#!/usr/bin/env bash
# Downloads today's states and provinces from Natural Earth (public domain), writes
# public/regions.json and public/region-rulers.json, and redraws the borders of 1994 and 2012
# along them: see build-regions.mjs. Output is committed so a clone just works.
set -euo pipefail

SRC="https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip"
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ modern provinces"
curl -fsSL "$SRC" -o "$TMP/regions.zip"
mkdir "$TMP/regions"
unzip -q "$TMP/regions.zip" -d "$TMP/regions"
node "$HERE/build-regions.mjs" shapes "$TMP/regions/ne_10m_admin_1_states_provinces.shp"
"$HERE/fit-coast.sh" "$HERE/../public/regions.json"
node "$HERE/build-regions.mjs" owners
