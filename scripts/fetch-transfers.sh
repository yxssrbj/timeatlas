#!/usr/bin/env bash
# Downloads the Correlates of War list of land transfers, writes public/transfers.json, and
# checks the maps' gains by it again.
set -euo pipefail

SRC="https://correlatesofwar.org/wp-content/uploads/terr-changes-v6.zip"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ land transfers"
curl -fsSL "$SRC" -o "$TMP/transfers.zip"
mkdir "$TMP/list"
unzip -q "$TMP/transfers.zip" -d "$TMP/list"
node "$(dirname "$0")/build-transfers.mjs" "$TMP/list/tc2018.csv"
node "$(dirname "$0")/build-gains.mjs"
