#!/usr/bin/env bash
# Joins a made-up family call with a `sample` build on a running emulator.
# Usage: call-on-android.sh <app.apk> <folder for pictures>
set -euo pipefail

APK=$1
OUT=$2
APP=family.bundu.home

picture() { adb exec-out screencap -p > "$OUT/$1.png"; }

finish() {
  picture last || true
  adb logcat -d > "$OUT/log.txt" || true
}
trap finish EXIT

# Presses what has this name on the screen, waiting for it to appear. Some
# versions of Android write their buttons in capitals.
press() {
  local spot
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    spot=$(adb shell cat /sdcard/screen.xml 2> /dev/null | NAME="$1" node -e '
      const xml = require("fs").readFileSync(0, "utf8");
      const named = (xml.match(/<node [^>]*>/g) ?? []).filter((each) =>
        ["text", "content-desc"].some((key) =>
          each.toLowerCase().includes(` ${key}="${process.env.NAME.toLowerCase()}"`)));
      // A field has the same name as the words above it.
      const node = named.find((each) => each.includes("EditText")) ?? named[0];
      const edges = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      if (edges) {
        const [left, top, right, bottom] = edges.slice(1).map(Number);
        console.log((left + right) >> 1, (top + bottom) >> 1);
      }') || true
    if [ -n "$spot" ]; then
      # shellcheck disable=SC2086 # Two numbers.
      adb shell input tap $spot
      echo "Pressed $1"
      return
    fi
    sleep 1
  done
  echo "\"$1\" is not on the screen"
  return 1
}

adb wait-for-device
# The keyboard would cover the buttons below the name.
adb shell settings put secure show_ime_with_hard_keyboard 0
adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null

press "Sign in"
press "Call"
press "Your name"
adb shell input text Tariro
press "Video call"
sleep 2
picture 1-first-question
press "While using the app"
press "While using the app"
sleep 6
picture 2-before-the-call
press "Join the call"
sleep 8
picture 3-on-the-call
press "Mute"
press "Stop video"
sleep 2
picture 4-muted-and-hidden
press "Start video"
adb shell input keyevent KEYCODE_HOME
sleep 5
adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER \
  "$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$APP" | tail -1 | tr -d '\r')"
sleep 6
picture 5-back-from-another-app
press "Leave"
sleep 2
picture 6-after-the-call

adb logcat -d > "$OUT/log.txt"
if grep -A 20 "FATAL EXCEPTION\|Fatal signal" "$OUT/log.txt"; then
  echo "The app closed by itself"
  exit 1
fi
