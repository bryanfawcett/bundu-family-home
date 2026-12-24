#!/usr/bin/env bash
# Sends store/<page>.json to the App Store as a draft, then reads the page back.
# The review contact and password on the page are neither changed nor printed.
# Expo clears every text that the file leaves out, so all of them must be there.
set -euo pipefail

page=$1
eas=/tmp/eas/node_modules/.bin/eas

node -e '
  const text = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).apple.info["en-US"];
  const needed = ["title", "subtitle", "description", "keywords", "promoText", "supportUrl",
    "marketingUrl", "privacyPolicyUrl", "privacyPolicyText", "screenshots"];
  const missing = needed.filter((name) => !text[name]?.length && !Object.keys(text[name] ?? {}).length);
  if (missing.length) {
    console.error(`Missing in ${process.argv[1]}, and Expo would clear it: ${missing.join(", ")}`);
    process.exit(1);
  }' "store/$page.json"

trap 'rm -f store.config.json' EXIT
cp "store/$page.json" store.config.json
"$eas" metadata:push --profile production --non-interactive

rm store.config.json
"$eas" metadata:pull --profile production --non-interactive
node -p '
  const { apple } = JSON.parse(require("fs").readFileSync("store.config.json", "utf8"));
  delete apple.review;
  JSON.stringify(apple, null, 2)'
