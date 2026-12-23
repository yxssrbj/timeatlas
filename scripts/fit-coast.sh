#!/usr/bin/env bash
# Downloads Natural Earth's land outline and country units (public domain) and fits the given topojson files
# to it: see fit-coast.mjs. With no files, fits every border year and the provinces.
set -euo pipefail

SRC="https://naciscdn.org/naturalearth"
PUBLIC="$(cd "$(dirname "$0")/.." && pwd)/public"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [ $# -eq 0 ]; then set -- "$PUBLIC"/borders/[0-9]*.json "$PUBLIC/provinces.json"; fi

echo "→ coastline"
curl -fsSL "$SRC/50m/physical/ne_50m_land.zip" -o "$TMP/land.zip"
curl -fsSL "$SRC/10m/cultural/ne_10m_admin_0_map_units.zip" -o "$TMP/units.zip"
mkdir "$TMP/land" "$TMP/units"
unzip -q "$TMP/land.zip" -d "$TMP/land"
unzip -q "$TMP/units.zip" -d "$TMP/units"
node "$(dirname "$0")/fit-coast.mjs" "$TMP/land/ne_50m_land.shp" "$TMP/units/ne_10m_admin_0_map_units.shp" "$@"
