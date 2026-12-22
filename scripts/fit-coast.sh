#!/usr/bin/env bash
# Downloads Natural Earth's land outline (public domain) and fits the given topojson files
# to it: see fit-coast.mjs. With no files, fits every border year and the provinces.
set -euo pipefail

SRC="https://naciscdn.org/naturalearth/50m/physical/ne_50m_land.zip"
PUBLIC="$(cd "$(dirname "$0")/.." && pwd)/public"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [ $# -eq 0 ]; then set -- "$PUBLIC"/borders/[0-9]*.json "$PUBLIC/provinces.json"; fi

echo "→ coastline"
curl -fsSL "$SRC" -o "$TMP/land.zip"
mkdir "$TMP/land"
unzip -q "$TMP/land.zip" -d "$TMP/land"
node "$(dirname "$0")/fit-coast.mjs" "$TMP/land/ne_50m_land.shp" "$@"
