import assert from "node:assert/strict";
import { test } from "node:test";
import { coverScreen, isWide, sentAt } from "./words.ts";

const now = new Date(2026, 11, 24, 18, 0);
const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour, 5).toISOString();

test("shows only the time for today", () => {
  assert.equal(sentAt(at(24, 15), "12h", now), "3:05 PM");
  assert.equal(sentAt(at(24, 9), "24h", now), "09:05");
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
