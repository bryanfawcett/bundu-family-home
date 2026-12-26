#!/usr/bin/env bash
# Joins a made-up family call with a `sample` build on a running emulator.
# Usage: call-on-android.sh <app.apk> <folder for pictures>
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

# The keyboard would cover the buttons below the name.
adb wait-for-device
adb shell settings put secure show_ime_with_hard_keyboard 0
start "$APK"

# The call then shows outside the app too.
adb shell pm grant "$APP" android.permission.POST_NOTIFICATIONS
press "Sign in"
press "Call"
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
sleep 8
picture 5-camera-on-again
adb shell input keyevent KEYCODE_HOME
sleep 3
picture 5b-another-app
adb shell cmd statusbar expand-notifications
sleep 2
picture 5c-the-call-in-the-notifications
adb shell cmd statusbar collapse
sleep 1
adb shell am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER \
  "$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$APP" | tail -1 | tr -d '\r')"
sleep 6
picture 6-back-from-another-app
press "Leave"
sleep 2
picture 7-after-the-call

adb logcat -d > "$OUT/log.txt"
if grep -A 20 "FATAL EXCEPTION\|Fatal signal" "$OUT/log.txt"; then
  echo "The app closed by itself"
  exit 1
fi
