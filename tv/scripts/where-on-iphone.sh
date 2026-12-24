#!/usr/bin/env bash
# Tries the question about where the phone is with a `sample-mobile` build on a
# Mac's iPhone simulator: allowed, and then refused.
# Usage: where-on-iphone.sh <path to the .app> <folder for the pictures>
set -euo pipefail

app=$1
out=$2
id=family.bundu.home

phone=$(xcrun simctl create "Family iPhone" "iPhone 17")
trap 'picture last || true; xcrun simctl delete "$phone"' EXIT
xcrun simctl bootstatus "$phone" -b

agent() {
  npx --yes agent-device@0.22.11 "$@" --platform ios --udid "$phone" --session where
}
picture() { xcrun simctl io "$phone" screenshot "$out/$1.png"; }
# The weather is at the end of the page.
to_weather() {
  xcrun simctl install "$phone" "$app"
  agent open "$id"
  agent click "Sign in" --settle
  sleep 5
  agent scroll bottom --settle
}
ask() { agent find "Show the weather where I am" click; }

# Singapore. The app is told only roughly where that is.
xcrun simctl location "$phone" set 1.35,103.82

to_weather
picture iphone-1-before-any-question
ask
sleep 2
picture iphone-2-question
agent alert accept
agent wait text "Near 1." 60000
picture iphone-3-where-i-am

agent close
xcrun simctl uninstall "$phone" "$id"
to_weather
ask
sleep 2
agent alert dismiss
sleep 2
picture iphone-4-refused
# The bar at the bottom has a Profile too.
agent click 'role=button label="Profile"' --settle
# Its name ends with the place it shows now.
agent find "Place for the weather" click
sleep 2
agent wait text "Allow location in settings" 10000
picture iphone-5-refused-in-settings
