#!/usr/bin/env bash
# Puts the app's three widgets on the home screen of a running emulator, with a
# `sample` build. Usage: widgets-on-android.sh <app.apk> <folder for pictures>
set -euo pipefail

APK=$1
OUT=$2
APP=family.bundu.home

# shellcheck source=on-android.sh
. "$(dirname "$0")/on-android.sh"
trap 'picture widgets-last || true; adb pull /sdcard/screen.xml "$OUT/widgets-screen.xml" || true' EXIT

# The scenes follow the sun, so this phone is in Harare, at a set hour of today.
adb root > /dev/null
adb wait-for-device
adb shell settings put global auto_time 0
adb shell cmd alarm set-timezone Africa/Harare
at() { adb shell cmd alarm set-time "$(date -u -d "today $1" +%s)000"; }

at 10:00 # noon there
start "$APK"
# Someone may be signed in already.
press "Sign in" || true
# Someone in the chat also sees who is on a call.
press "Family"
adb shell input swipe 500 1500 500 600 600
press "I understand, let me in" || true
press "Home"
sleep 8

size=$(adb shell wm size | tail -1 | grep -o '[0-9]*x[0-9]*')
width=${size%x*}
height=${size#*x}

# Holding the free part of the home screen, below where the first one goes.
for name in "Family board" "Weather" "Countdown"; do
  adb shell input keyevent KEYCODE_HOME
  sleep 2
  adb shell input swipe $((width / 5)) $((height * 56 / 100)) \
    $((width / 5)) $((height * 56 / 100)) 1200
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
both() {
  # From the app to the page that was last open, and then to the first one.
  for _ in 1 2 3; do
    adb shell input keyevent KEYCODE_HOME
    sleep 2
  done
  picture "$1"
  adb shell input swipe $((width * 9 / 10)) $((height * 56 / 100)) \
    $((width / 10)) $((height * 56 / 100)) 300
  sleep 2
  picture "$1-2"
  adb shell input swipe $((width / 4)) $((height * 56 / 100)) \
    $((width * 9 / 10)) $((height * 56 / 100)) 300
}
adb shell input tap $((width / 5)) $((height * 56 / 100))
both widgets-by-day
adb shell cmd uimode night yes
at 20:00
adb shell am force-stop "$APP"
# They change when the app next opens or updates them.
adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null
press "Sign in" || true
press "Home"
sleep 15
both widgets-at-night
