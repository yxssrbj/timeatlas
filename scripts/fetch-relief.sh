#!/usr/bin/env bash
# Downloads Natural Earth's shaded relief (public domain), and bends it into the map's
# projection as public/relief.png: shadow and sunlit slope over clear ground, so the page
# lays it over the realm colours as it is. Output is committed so a clone just works.
#
# shortcut: macOS only (sips reads the TIFF); on Linux swap in gdal_translate -of BMP.
set -euo pipefail

SRC="https://naciscdn.org/naturalearth/50m/raster/SR_50M.zip"
OUT="$(cd "$(dirname "$0")/.." && pwd)/public/relief.png"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ shaded relief"
curl -fsSL "$SRC" -o "$TMP/sr.zip"
mkdir "$TMP/sr"
unzip -q "$TMP/sr.zip" -d "$TMP/sr"
sips -s format bmp "$TMP/sr/SR_50M.tif" --out "$TMP/sr.bmp" >/dev/null

node "$(dirname "$0")/build-relief.mjs" "$TMP/sr.bmp" "$OUT"
