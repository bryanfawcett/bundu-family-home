import assert from "node:assert/strict";
import { test } from "node:test";
import {
  coverScreen,
  hourText,
  isWide,
  onCallText,
  sentAt,
  siteStep,
} from "./words.ts";

const now = new Date(2026, 11, 24, 18, 0);
const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour, 5).toISOString();

test("shows only the time for today", () => {
  assert.equal(sentAt(at(24, 15), "12h", now), "3:05 PM");
  assert.equal(sentAt(at(24, 9), "24h", now), "09:05");
});

test("says an hour in the clock's own way", () => {
  assert.equal(hourText(20, "12h"), "8:00 PM");
  assert.equal(hourText(7, "24h"), "07:00");
});

test("adds the day to anything older", () => {
  assert.equal(sentAt(at(23, 0), "12h", now), "Wed 23 Dec, 12:05 AM");
});

test("gives tablets two columns, and phones one either way up", () => {
  assert.ok(isWide(820, 1180) && isWide(1180, 820));
  assert.ok(!isWide(390, 844) && !isWide(932, 430));
});

test("covers any screen with the painting", () => {
  for (const [width, height] of [
    [390, 844],
    [1180, 820],
    [1920, 1080],
  ]) {
    const { left, top, transform } = coverScreen(width, height);
    const [{ scale }] = transform;
    assert.ok(1920 * scale >= width - 0.01 && 1080 * scale >= height - 0.01);
    assert.equal(left + 960, width / 2);
    assert.equal(top + 540, height / 2);
  }
});

test("says who is on a call", () => {
  assert.equal(onCallText(["Zoë"]), "Zoë is on a call");
  assert.equal(onCallText(["Zoë", "Kuda"]), "Zoë and Kuda are on a call");
  assert.equal(
    onCallText(["Zoë", "Kuda", "Nomsa"]),
    "Zoë and 2 others are on a call",
  );
});

test("keeps people in the app when they follow a link in one of its pages", () => {
  const home = "https://home.example";
  const step = (address: string) => siteStep(address, home);
  assert.equal(step(`${home}/profile`), "stay");
  assert.equal(step(`${home}/help/themes#colours`), "stay");
  assert.equal(step(`${home}/familyx`), "stay");
  assert.equal(step(`${home}/`), "app");
  assert.equal(step(`${home}/signage?settings=1`), "app");
  assert.equal(step(`${home}/family`), "app");
  assert.equal(step(`${home}/sign-in?from=/profile`), "sign-in");
  assert.equal(step(`${home}/help/sample-theme.zip`), "elsewhere");
  assert.equal(step("https://home.example.evil.com/profile"), "elsewhere");
  assert.equal(step("mailto:help@example.com"), "elsewhere");
});
