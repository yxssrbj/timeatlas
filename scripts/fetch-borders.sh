#!/usr/bin/env bash
# Downloads Historical Basemaps snapshots, simplifies them, writes public/borders/<year>.json
# (topojson) plus index.json. Re-run to refresh; output is committed so a clone just works.
set -euo pipefail

YEARS=(1500 1530 1600 1650 1700 1715 1783 1800 1815 1871 1880 1900 1914 1920 1930 1938 1945 1960 1994 2012)
SRC="https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson"
OUT="$(cd "$(dirname "$0")/.." && pwd)/public/borders"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir -p "$OUT"
for y in "${YEARS[@]}"; do
  echo "→ $y"
  curl -fsSL "$SRC/world_$y.geojson" -o "$TMP/$y.geojson"
  # Each island on its own: keep-shapes saves only a country's largest piece, which lost Corsica.
  npx -y mapshaper -i "$TMP/$y.geojson" \
    -each 'id = this.id, wikipedia = this.properties.wikipedia || ""' \
    -explode \
    -simplify 6% keep-shapes \
    -dissolve id multipart copy-fields=NAME,SUBJECTO,wikipedia \
    -filter-fields NAME,SUBJECTO,wikipedia \
    -o format=topojson "$OUT/$y.json" >/dev/null
done

"$(dirname "$0")/fit-coast.sh" "$OUT"/[0-9]*.json
"$(dirname "$0")/correct-maps.sh"
"$(dirname "$0")/fetch-regions.sh"
printf '%s\n' "${YEARS[@]}" | python3 -c "import sys,json;print(json.dumps([int(l) for l in sys.stdin]))" > "$OUT/index.json"
node "$(dirname "$0")/build-names.mjs"
node "$(dirname "$0")/build-gains.mjs"
echo "done → $OUT"
