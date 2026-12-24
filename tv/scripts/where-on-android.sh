#!/usr/bin/env bash
# Tries the question about where the phone is with a `sample` build on a running
# emulator: refused for good, and then allowed.
# Usage: where-on-android.sh <app.apk> <folder for pictures>
set -euo pipefail

APK=$1
OUT=$2
APP=family.bundu.home

# shellcheck source=on-android.sh
. "$(dirname "$0")/on-android.sh"

finish() {
  picture last || true
  adb logcat -d > "$OUT/log.txt" || true
}
trap finish EXIT

# Whether these words are anywhere on the screen, within a minute or so.
shows() {
  for _ in $(seq 25); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    if adb shell cat /sdcard/screen.xml | grep -oE "$1"; then return; fi
    sleep 1
  done
  echo "\"$1\" is not on the screen"
  return 1
}
# The weather is at the end of the page.
to_weather() {
  press "Sign in"
  sleep 5
  adb shell input swipe 500 1800 500 400 400
  adb shell input swipe 500 1800 500 400 400
  sleep 2
}

# Singapore. The app is told only roughly where that is.
adb wait-for-device
adb emu geo fix 103.82 1.35

start "$APK"
to_weather
picture 1-before-any-question
press "Show the weather where I am"
sleep 3
picture 2-first-question
press "Don’t allow"
press "Show the weather where I am"
press "Don’t allow"
sleep 2
picture 3-refused
press "Profile"
press "Place for the weather"
shows "Allow location in settings"
picture 4-refused-in-settings

adb shell pm clear "$APP"
adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null
to_weather
press "Show the weather where I am"
press "While using the app"
shows 'Near 1\.[0-9]+, 103\.[0-9]+'
picture 5-where-i-am

if adb logcat -d | grep -A 20 "FATAL EXCEPTION\|Fatal signal"; then
  echo "The app closed by itself"
  exit 1
fi
