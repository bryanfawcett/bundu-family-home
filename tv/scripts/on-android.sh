# shellcheck shell=bash
# What the scripts for an Android emulator share. They set APP and OUT first.

picture() { adb exec-out screencap -p > "$OUT/$1.png"; }

# Presses what has this name on the screen, waiting for it to appear. Some
# versions of Android write their buttons in capitals. With milliseconds as
# well, it holds, and part of the name is enough.
press() {
  local spot
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/screen.xml > /dev/null 2>&1 || true
    spot=$(adb shell cat /sdcard/screen.xml 2> /dev/null | NAME="$1" HOLD="${2:-}" node -e '
      const xml = require("fs").readFileSync(0, "utf8");
      const name = process.env.NAME.toLowerCase();
      const fits = (words) =>
        process.env.HOLD ? words?.includes(name) : words === name;
      const named = (xml.match(/<node [^>]*>/g) ?? []).filter((each) =>
        ["text", "content-desc"].some((key) =>
          fits(each.toLowerCase().match(` ${key}="([^"]*)"`)?.[1])));
      // Words above a field or a button can have the same name as it. A message
      // comes before its answers, which quote it.
      const node =
        named.find((each) => each.includes("EditText")) ??
        named.at(process.env.HOLD ? 0 : -1);
      const edges = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
      if (edges) {
        const [left, top, right, bottom] = edges.slice(1).map(Number);
        console.log((left + right) >> 1, (top + bottom) >> 1);
      }') || true
    if [ -n "$spot" ]; then
      if [ -n "${2:-}" ]; then
        # shellcheck disable=SC2086 # Two numbers.
        adb shell input swipe $spot $spot "$2"
      else
        # shellcheck disable=SC2086
        adb shell input tap $spot
      fi
      echo "Pressed $1"
      return
    fi
    sleep 1
  done
  echo "\"$1\" is not on the screen"
  return 1
}

# Installs the app and opens it.
start() {
  adb wait-for-device
  adb install -r "$1"
  adb logcat -c
  adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 > /dev/null
}
