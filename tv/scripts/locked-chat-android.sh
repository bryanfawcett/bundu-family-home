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

# Quotes come out of this list in more than one way, so it takes a pattern.
on_screen() {
  adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
  adb shell cat /sdcard/screen.xml 2> /dev/null | grep -q "$1"
}

# Waits for these words, anywhere on the screen.
sees() {
  for _ in $(seq 20); do
    if on_screen "$1"; then
      echo "Sees $1"
      return
    fi
    sleep 1
  done
  echo "\"$1\" is not on the screen"
  return 1
}
# Goes down the page, half a screen at a time, until these words are on it.
down_to() {
  for _ in $(seq 8); do
    if on_screen "$1"; then
      echo "Came to $1"
      return
    fi
    adb shell input swipe 500 1500 500 700 800
  done
  echo "\"$1\" is not on the page"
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
down_to "asks to come in"
picture 2-zoe-asks
down_to "The codes match, let it in"
press "The codes match, let it in"
sees "tablet"
picture 3-zoe-is-in
adb shell input keyevent KEYCODE_BACK

write "Kisimusi"
# Her tablet has keys of its own, and answers only what it could open.
sees "I can read .*Kisimusi"
picture 4-both-ways

press "Our family"
down_to "Take out Zoë's tablet"
press "Take out Zoë's tablet"
press "Take out"
sleep 3
picture 5-zoe-is-out
adb shell input keyevent KEYCODE_BACK
write "Secret"
sees "Secret"
sleep 8
if on_screen "I can read .*Secret"; then
  echo "A device that was taken out still reads"
  exit 1
fi
picture 6-zoe-reads-nothing-new

adb logcat -d > "$OUT/log.txt"
if grep -A 20 "FATAL EXCEPTION\|Fatal signal" "$OUT/log.txt"; then
  echo "The app closed by itself"
  exit 1
fi
