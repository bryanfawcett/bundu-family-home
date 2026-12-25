/**
 * Writes TestFlight's "What to Test" for a release: what is new, from the
 * titles GitHub put in the release, then what to try on that device.
 *   node scripts/test-notes.mjs <apple-tv | iphone> < <the release's text>
 */
import { readFileSync } from "node:fs";

const TRY = {
  "apple-tv": `Please try: press any button to bring up the bar, move left to open the sidebar, and open Settings. Pick a theme, choose a town and see the picture change between day and night. Leave the TV alone for a few minutes to see the screensaver.

Please tell us if anything is hard to reach with the remote, hard to read from the sofa, or slow.`,
  iphone: `Please try: send a message and a photo in the family chat, hold a message to answer or react to it, start a call, turn on notifications in Settings and ask someone to write while the app is closed, pick a theme, and change your name under Profile. Under Settings, Privacy you can ask us to delete your account, and take that back.

Please tell us if a message or a notification is late, a call has no sound or picture, or anything is hard to find.`,
};

const device = process.argv[2];
if (!TRY[device]) throw new Error("Name a device: apple-tv or iphone");

// Only what is new or mended, and on Apple TV nothing that is just for phones.
const news = [
  ...readFileSync(0, "utf8").matchAll(
    /^\* (?:feat|fix)(?:\([^)]*\))?: (.+) by @\S+ in \S+$/gm,
  ),
]
  .map(([, title]) => title)
  .filter(
    (title) =>
      device === "iphone" ||
      !/phone|tablet/i.test(title) ||
      /\bTV\b/.test(title),
  )
  .map((title) => `- ${title[0].toUpperCase()}${title.slice(1)}`);

if (news.length) console.log(`New in this version:\n${news.join("\n")}\n`);
console.log(TRY[device]);
