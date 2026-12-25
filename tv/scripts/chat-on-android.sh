#!/usr/bin/env bash
# Uses the made-up family's chat with a `sample` build on a running emulator.
# Usage: chat-on-android.sh <app.apk> <folder for pictures>
set -euo pipefail

APK=$1
OUT=$2
APP=family.bundu.home

# shellcheck source=on-android.sh
. "$(dirname "$0")/on-android.sh"
trap 'picture chat-last || true' EXIT

adb wait-for-device
adb shell settings put secure show_ime_with_hard_keyboard 0
adb uninstall "$APP" > /dev/null 2>&1 || true
start "$APK"

press "Sign in"
press "Family"
adb shell input swipe 500 1500 500 600 600
sleep 2
press "I understand, let me in"
sleep 3
# The offer to tell about new messages takes room from the chat.
picture chat-0-offer
press "Not now"
sleep 1
picture chat-1
press "Save one for me" 900
sleep 2
picture chat-2-options
press "Heart"
sleep 2
press "Save one for me" 900
press "Reply"
sleep 1
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell input text "On%smy%sway"
sleep 2
picture chat-3-answer
press "Send"
sleep 2
picture chat-4-answered
adb shell input keyevent KEYCODE_BACK
adb shell settings put secure show_ime_with_hard_keyboard 0
# The photo is further up than one screen.
adb shell input swipe 500 1000 500 1700 600
sleep 1
adb shell input swipe 500 1000 500 1400 600
sleep 1
press "Photo from" 60
sleep 2
picture chat-5-photo
adb shell input keyevent KEYCODE_BACK
sleep 1
press "Save one for me" 900
# Tariro is a parent, and a parent removes a message instead of reporting it.
press "Remove"
sleep 2
picture chat-6-remove
press "Keep it"
press "Block"
sleep 2
picture chat-7-block
press "Go back"
adb shell input keyevent KEYCODE_BACK
sleep 1
press "Write a message"
adb shell input text "oh%sshit"
press "Send"
sleep 2
picture chat-8-rude-word
