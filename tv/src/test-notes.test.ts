import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const release = `## What's Changed
* feat: the new Profile in the phone and tablet apps by @someone in https://github.com/a/b/pull/1
* fix: messages arrive at once on Apple TV and phones by @someone in https://github.com/a/b/pull/2
* test: more pictures by @someone in https://github.com/a/b/pull/3


**Full Changelog**: https://github.com/a/b/compare/1...2`;

const script = fileURLToPath(
  new URL("../scripts/test-notes.mjs", import.meta.url),
);
const notes = (device: string, input: string) =>
  execFileSync("node", [script, device], { input, encoding: "utf8" });

test("TestFlight's testers read what is new and mended, not the work behind it", () => {
  assert.match(
    notes("iphone", release),
    /^New in this version:\n- The new Profile in the phone and tablet apps\n- Messages arrive at once on Apple TV and phones\n\nPlease try: send/,
  );
});

test("Apple TV's testers don't read what only phones have", () => {
  assert.match(
    notes("apple-tv", release),
    /^New in this version:\n- Messages arrive at once on Apple TV and phones\n\nPlease try: press/,
  );
});

test("testers still read what to try when nothing is new", () => {
  assert.match(notes("apple-tv", ""), /^Please try: press any button/);
});
