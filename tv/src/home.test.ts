import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HOME_ORIGIN,
  START_URL,
  isHome,
  keepsCrashing,
  readMessage,
} from "./home.ts";

test("opens on the display, over HTTPS", () => {
  assert.equal(new URL(START_URL).protocol, "https:");
  assert.ok(isHome(START_URL));
});

test("stays on the family home", () => {
  assert.ok(isHome(`${HOME_ORIGIN}/sign-in?from=%2Fsignage`));
  for (const url of [
    "http://home.bundu.family/signage",
    "https://home.bundu.family.example.com/",
    "https://home.bundu.family@example.com/",
    "https://bundu.family/",
    "intent://home.bundu.family/#Intent;scheme=https;end",
    "javascript:alert(1)",
    "not a url",
  ]) {
    assert.ok(!isHome(url), url);
  }
});

test("reads only the messages the site is meant to send", () => {
  assert.deepEqual(readMessage('{"type":"settings","open":true}'), {
    type: "settings",
    open: true,
  });
  assert.deepEqual(readMessage('{"type":"keep-awake","on":false}'), {
    type: "keep-awake",
    on: false,
  });
  assert.deepEqual(readMessage('{"type":"ready"}'), { type: "ready" });
  for (const raw of [
    "",
    "null",
    "[]",
    '{"type":"settings"}',
    '{"type":"keep-awake","on":"yes"}',
    '{"type":"other","on":true}',
  ]) {
    assert.equal(readMessage(raw), null, raw);
  }
});

test("reopens a page that crashed once, but not one that keeps crashing", () => {
  assert.ok(!keepsCrashing(null, 5_000));
  assert.ok(keepsCrashing(5_000, 13_000));
  assert.ok(!keepsCrashing(5_000, 3_600_000));
});
