#!/usr/bin/env bash
# Sends store/<page>.json to the App Store as a draft, then reads the page back.
# The review contact and password on the page are neither changed nor printed.
set -euo pipefail

page=$1
eas=/tmp/eas/node_modules/.bin/eas

trap 'rm -f store.config.json' EXIT
cp "store/$page.json" store.config.json
"$eas" metadata:push --profile production --non-interactive

rm store.config.json
"$eas" metadata:pull --profile production --non-interactive
node -p '
  const { apple } = JSON.parse(require("fs").readFileSync("store.config.json", "utf8"));
  delete apple.review;
  JSON.stringify(apple, null, 2)'
