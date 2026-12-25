#!/usr/bin/env bash
# Puts the app's three widgets on the home screen of a running emulator, with a
# `sample` build. Usage: widgets-on-android.sh <app.apk> <folder for pictures>
set -euo pipefail

APK=$1
OUT=$2
# Used by the script below.
# shellcheck disable=SC2034
APP=family.bundu.home

# shellcheck source=on-android.sh
. "$(dirname "$0")/on-android.sh"
trap 'picture widgets-last || true; adb pull /sdcard/screen.xml "$OUT/widgets-screen.xml" || true' EXIT

start "$APK"
# Someone may be signed in already.
press "Sign in" || true
sleep 8

size=$(adb shell wm size | tail -1 | grep -o '[0-9]*x[0-9]*')
width=${size%x*}
height=${size#*x}

# Each goes to a home screen of its own, wherever there is room.
for name in "Family board" "Weather" "Countdown"; do
  adb shell input keyevent KEYCODE_HOME
  sleep 2
  adb shell input swipe $((width / 2)) $((height * 45 / 100)) \
    $((width / 2)) $((height * 45 / 100)) 1200
  press "Widgets"
  sleep 3
  # The list of apps, then this app's widgets, then the button on the chosen one.
  press "Bundu Family"
  sleep 3
  picture "widgets-list"
  press "$name" || {
    adb shell input swipe $((width / 2)) $((height * 75 / 100)) \
      $((width / 2)) $((height * 45 / 100)) 600
    press "$name"
  }
  sleep 2
  picture "widget-$(echo "$name" | tr ' ' '-')"
  press "Add"
  sleep 3
done
adb shell input keyevent KEYCODE_HOME
sleep 3
picture widgets-on-the-home-screen
adb shell cmd uimode night yes
sleep 5
picture widgets-at-night
