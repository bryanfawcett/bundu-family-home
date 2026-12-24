#!/usr/bin/env bash
# Takes Google Play's pictures of a `store-pictures` build, on an emulator without a
# camera notch. Google wants exactly 9:16 or 16:9.
# Usage: store-pictures-android.sh <app.apk> <folder> <width>x<height> <density>
set -euo pipefail

APK=$1
OUT=$2
SIZE=$3
DENSITY=$4
APP=family.bundu.home
mkdir -p "$OUT"

# shellcheck source=on-android.sh
. "$(dirname "$0")/on-android.sh"
trap 'picture last || true' EXIT

adb wait-for-device
adb shell wm size "$SIZE"
adb shell wm density "$DENSITY"
# Somewhere it is day, so that the Home page shows daylight.
for zone in Africa/Harare America/New_York Pacific/Auckland; do
  hour=$(TZ=$zone date +%-H)
  if [ "$hour" -ge 8 ] && [ "$hour" -lt 16 ]; then break; fi
done
adb shell cmd alarm set-timezone "$zone"
# The keyboard would cover the button below the name.
adb shell settings put secure show_ime_with_hard_keyboard 0
adb uninstall "$APP" > /dev/null 2>&1 || true

# A quiet row at the top: full battery, full signal, nothing waiting.
bar() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" > /dev/null; }
adb shell settings put global sysui_demo_allowed 1
bar enter
bar battery -e level 100 -e plugged false
bar network -e wifi show -e level 4 -e fully true
bar network -e mobile hide
bar notifications -e visible false
# The clock at the top is held still, and the Home page shows the time too.
set_clock() {
  while [ "$(date +%-S)" -gt 50 ]; do sleep 1; done
  bar clock -e hhmm "$(adb shell date +%H%M | tr -d '\r')"
  sleep 1
}
set_clock

start "$APK"
adb shell pm grant "$APP" android.permission.CAMERA
adb shell pm grant "$APP" android.permission.RECORD_AUDIO

press "Sign in"
press "Family"
# On a phone, the button is below the floating bar.
MIDDLE=$((${SIZE%x*} / 2)) LOW=$((${SIZE#*x} * 6 / 10)) HIGH=$((${SIZE#*x} / 4))
adb shell input swipe "$MIDDLE" "$LOW" "$MIDDLE" "$HIGH" 600
sleep 2
press "I understand, let me in"
sleep 3
picture 2-chat
press "Our family"
sleep 2
picture 3-family
# Back leads to the chat, not out of the app.
adb shell input keyevent KEYCODE_BACK
sleep 1
press "Home"
sleep 4
set_clock
picture 1-home
press "Themes"
sleep 2
# On a phone, the theme is below the floating bar too.
adb shell input swipe "$MIDDLE" "$LOW" "$MIDDLE" "$HIGH" 600
sleep 2
press "African Christmas"
sleep 2
adb shell input swipe "$MIDDLE" "$HIGH" "$MIDDLE" "$LOW" 600
sleep 3
picture 4-themes
press "Home"
sleep 6
set_clock
picture 6-home-in-a-theme
press "Profile"
sleep 3
picture 7-profile
press "Home"
sleep 2
press "Family call"
press "Video call"
sleep 4
press "Join the call"
sleep 6
press "Stop video"
sleep 4
picture 5-call
press "Leave"
