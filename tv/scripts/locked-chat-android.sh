#!/usr/bin/env bash
# Tries the locked chat with a `sample-locked` build on a running emulator: a
# parent's phone starts it, lets Zoë's tablet in, and both read each other.
# Usage: locked-chat-android.sh <app.apk> <folder for pictures>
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

# Waits for these words, anywhere on the screen.
sees() {
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    if adb shell cat /sdcard/screen.xml 2> /dev/null | grep -qF "$1"; then
      echo "Sees $1"
      return
    fi
    sleep 1
  done
  echo "\"$1\" is not on the screen"
  return 1
}
write() {
  press "Write a message"
  adb shell input text "$1"
  press "Send"
}

adb wait-for-device
adb shell settings put secure show_ime_with_hard_keyboard 0
start "$APK"

press "Sign in"
press "Family"
press "Your name"
adb shell input text Tariro
press "I understand, let me in"

# Nobody else is in yet, so Zoë can't read this one.
write "Mhoro"
sees "Mhoro"
picture 1-first-message
press "Our family"
for _ in 1 2 3; do adb shell input swipe 500 1600 500 500; done
sees "asks to come in"
picture 2-zoe-asks
press "The codes match, let it in"
sees "tablet"
picture 3-zoe-is-in
adb shell input keyevent KEYCODE_BACK

write "Kisimusi"
# Her tablet has keys of its own, and answers only what it could open.
sees "I can read &quot;Kisimusi&quot;"
picture 4-both-ways

press "Our family"
for _ in 1 2 3; do adb shell input swipe 500 1600 500 500; done
press "Take out Zoë's tablet"
press "Take out"
sleep 3
picture 5-zoe-is-out
adb shell input keyevent KEYCODE_BACK
write "Secret"
sees "Secret"
sleep 8
if adb shell uiautomator dump /sdcard/screen.xml > /dev/null &&
  adb shell cat /sdcard/screen.xml | grep -qF "I can read &quot;Secret&quot;"; then
  echo "A device that was taken out still reads"
  exit 1
fi
picture 6-zoe-reads-nothing-new

adb logcat -d > "$OUT/log.txt"
if grep -A 20 "FATAL EXCEPTION\|Fatal signal" "$OUT/log.txt"; then
  echo "The app closed by itself"
  exit 1
fi
