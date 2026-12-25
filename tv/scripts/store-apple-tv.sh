#!/usr/bin/env bash
# Takes the App Store's pictures of the Apple TV app, on a Mac, with a made-up
# family. The app's clock is set to match the light outside.
#   scripts/store-apple-tv.sh <path to the .app> <folder for the pictures>
set -euo pipefail

app=$1
out=$2
id=family.bundu.home
mkdir -p "$out"

tv=$(xcrun simctl create "Family TV" "Apple TV 4K (3rd generation)")
trap 'xcrun simctl delete "$tv"' EXIT
xcrun simctl bootstatus "$tv" -b
xcrun simctl install "$tv" "$app"

agent() {
  npx --yes agent-device@0.22.11 "$@" --platform ios --target tv --udid "$tv" --session store
}
press() {
  for button in "$@"; do agent tv-remote press "$button"; done
}
picture() {
  sleep "${2:-2}"
  xcrun simctl io "$tv" screenshot "$out/$1.png"
}
# Opens the app again where it is this hour of the day. The made-up family signs
# in on its own. The second launch only brings the app back to the front.
open_at() {
  local ahead=$((($1 - 10#$(date -u +%H) + 36) % 24 - 12))
  # In these names of time zones, minus is east.
  SIMCTL_CHILD_TZ="Etc/GMT$(printf '%+d' $((-ahead)))" \
    xcrun simctl launch --terminate-running-process "$tv" "$id"
  sleep 4
  xcrun simctl launch "$tv" "$id"
  sleep 28
}
# Up brings the bar back, and Home hides it at once.
theme() {
  press up right select right "$@" select
  press back select
}
# "Home" and "Work" are above the towns, and
# after the first pick "Find my place for me" is too.
above=()
town() {
  press up right select down down right down down ${above[@]+"${above[@]}"} "$@" select
  press back select
  above=(down)
}

# The first command prepares the remote, which takes minutes.
agent open "$id"
agent snapshot -i || true

open_at 18
town right right
theme right
picture 1-home-dusk 12
press up right select
picture 4-themes 3
press back
picture 5-screen-saver 55
press select

open_at 10
town right
picture 2-home-day 12
press up
picture 8-bar
press left
picture 9-sidebar
# Right closes the sidebar again, and Home hides the bar.
press right select

open_at 20
town down
theme down
picture 3-new-year 12
theme right right
picture 7-northern-christmas 12

open_at 9
town right
theme
press up right right select right down down down select
press back select
picture 6-mzizi-news 12
