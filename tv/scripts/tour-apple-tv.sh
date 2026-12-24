#!/usr/bin/env bash
# Walks through the sample Apple TV app with the remote alone, on a Mac, and
# saves a picture of every screen.
#   scripts/tour-apple-tv.sh <path to the .app> <folder for the pictures>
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
  npx --yes agent-device@0.22.11 "$@" --platform ios --target tv --udid "$tv" --session tour
}
press() {
  for button in "$@"; do agent tv-remote press "$button"; done
}
picture() {
  sleep "${2:-2}"
  xcrun simctl io "$tv" screenshot "$out/$1.png"
}
launch() {
  xcrun simctl launch --terminate-running-process "$tv" "$id"
}
# Brings the running app back to the front without restarting it. Stopping the
# app while the remote is attached sends the TV to its own home screen.
show() {
  xcrun simctl launch "$tv" "$id"
}

# The first command prepares the remote, which takes minutes.
agent open "$id"
agent snapshot -i || true

launch
for n in 1 2 3 4; do picture "00-opening-$n" 0; done
sleep 4
show
picture 01-sign-in 4
show
picture 02-home 25
# Up only brings the bar back. Left of its first button, the sidebar opens.
press up
picture 02-home-bar
press left
picture 02-sidebar
press right
picture 02-sidebar-closed
press left down down down select
picture 02-sidebar-weather
press back left back
picture 02-sidebar-back
press up right select
picture 03-settings
press down
picture 03-settings-display
press down
picture 03-settings-weather
press down
picture 03-settings-account
press down
picture 03-settings-more
press up up up up right right select
picture 04-theme-chosen
# Home hides the bar at once.
press back select
picture 05-african-christmas
# Picks a theme by its card, counted from the first one.
theme() {
  press up right select right "$@" select
  press back select
}
# Picks a made-up town, counted from the first one. The sun is in a different
# place over each. "Home" and "Work" are above the towns, and
# after the first pick "Find my place for me" is too.
above=()
town() {
  press up right select down down right down down ${above[@]+"${above[@]}"} "$@" select
  picture 03-settings-town
  press back select
  above=(down)
}
# The chosen theme from sunrise to night. A test checks the other themes' pictures.
all_day() {
  town
  picture "$1-1-dawn" 6
  town right
  picture "$1-2-day" 6
  town right right
  picture "$1-3-dusk" 6
  town down
  picture "$1-4-night" 6
}
all_day 05-african-christmas
theme right right
picture 05-northern-christmas 6
theme down
picture 05-new-year 6
theme down right
picture 05-uploaded 6
theme
picture 05-mzizi 6
theme right
picture 06-screen-saver 45
xcrun simctl io "$tv" recordVideo --codec h264 --force "$out/screen-saver.mp4" &
recording=$!
sleep 12
kill -INT "$recording"
wait "$recording" || true
picture 07-clock-moved 50
press select
picture 08-woken
press up right right select right down down down select
picture 09-news-on
press back
picture 10-news
press back
picture 11-apple-tv-home 4
launch
sleep 4
show
picture 12-opened-again 35
# Over the second town in the second row, dusk turns to night two minutes after the app starts.
launch
sleep 4
show
sleep 20
above=(down)
town down right
xcrun simctl io "$tv" recordVideo --codec h264 --force "$out/nightfall.mp4" &
recording=$!
sleep 200
kill -INT "$recording"
wait "$recording" || true
# Two minutes at full size are over a gigabyte.
avconvert --preset Preset1280x720 --source "$out/nightfall.mp4" --output "$out/nightfall.mov" --replace &&
  rm "$out/nightfall.mp4"
picture 13-after-nightfall
