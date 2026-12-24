import assert from "node:assert/strict";
import { test } from "node:test";
import { isAppSecret, isAppState } from "../../../lib/auth/app-sign-in.ts";
import { makeState, randomText, readAnswer } from "./sign-in.ts";

const BYTES = Uint8Array.from({ length: 32 }, (_, i) => 255 - i);
const STATE = makeState(BYTES);
const back = (query: string) =>
  readAnswer(`family.bundu.home://signed-in?${query}`, STATE);

test("makes what the website accepts", () => {
  assert.ok(isAppState(STATE));
  assert.ok(isAppSecret(randomText(BYTES)));
  assert.ok(!isAppState(randomText(BYTES)));
});

test("reads the code of its own sign-in only", () => {
  assert.deepEqual(back(`state=${STATE}&code=abc`), { code: "abc" });
  assert.deepEqual(back("state=app.other&code=abc"), { problem: "expired" });
  assert.deepEqual(back("code=abc"), { problem: "expired" });
  assert.deepEqual(
    readAnswer(`https://evil.example/?state=${STATE}&code=abc`, STATE),
    { problem: "unavailable" },
  );
});

test("says why there is no code", () => {
  assert.deepEqual(back(`state=${STATE}&problem=denied`), {
    problem: "denied",
  });
  assert.deepEqual(back(`state=${STATE}`), { problem: "unavailable" });
});
