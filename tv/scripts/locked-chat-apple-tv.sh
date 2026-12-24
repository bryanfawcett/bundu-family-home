#!/usr/bin/env bash
# Looks at the locked chat in a `sample-locked` Apple TV app, on a Mac: the code
# that a parent compares, and the message that comes once the TV is in.
#   scripts/locked-chat-apple-tv.sh <path to the .app> <folder for the pictures>
set -euo pipefail

app=$1
out=$2
id=family.bundu.home

tv=$(xcrun simctl create "Family TV" "Apple TV 4K (3rd generation)")
trap 'xcrun simctl delete "$tv"' EXIT
xcrun simctl bootstatus "$tv" -b
xcrun simctl install "$tv" "$app"
xcrun simctl launch "$tv" "$id"
# The sample signs in by itself after half a minute, and Zoë waits 15 seconds.
for n in $(seq -w 1 12); do
  sleep 6
  xcrun simctl io "$tv" screenshot "$out/apple-tv-$n.png"
done
xcrun simctl spawn "$tv" launchctl list | grep "$id"
