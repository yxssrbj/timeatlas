#!/usr/bin/env bash
# Downloads Natural Earth's country units (public domain), for the West Bank, Gaza and
# Northern Ireland, and corrects the maps from 1920 on: see correct-maps.mjs.
set -euo pipefail

SRC="https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_0_map_units.zip"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ corrections"
curl -fsSL "$SRC" -o "$TMP/units.zip"
mkdir "$TMP/units"
unzip -q "$TMP/units.zip" -d "$TMP/units"
node "$(dirname "$0")/correct-maps.mjs" "$TMP/units/ne_10m_admin_0_map_units.shp"
