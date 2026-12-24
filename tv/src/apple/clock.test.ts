import assert from "node:assert/strict";
import { test } from "node:test";
import { CHRISTMAS, countdownText, dateText, timeText } from "./clock.ts";

const christmasText = (now: Date) => countdownText(CHRISTMAS, now);

test("tells the time both ways", () => {
  const midnight = new Date(2026, 11, 24, 0, 5);
  const evening = new Date(2026, 11, 24, 18, 30);
  assert.equal(timeText(midnight, "12h"), "12:05");
  assert.equal(timeText(midnight, "24h"), "00:05");
  assert.equal(timeText(evening, "12h"), "6:30");
  assert.equal(timeText(evening, "24h"), "18:30");
  assert.equal(dateText(evening), "Thursday, December\u00a024");
});

test("counts the sleeps to Christmas", () => {
  assert.equal(
    christmasText(new Date(2026, 11, 23, 23)),
    "2 sleeps to Christmas",
  );
  assert.equal(
    christmasText(new Date(2026, 11, 24, 23)),
    "1 sleep to Christmas",
  );
  assert.equal(christmasText(new Date(2026, 11, 25, 9)), "It's Christmas Day!");
  assert.equal(
    christmasText(new Date(2026, 11, 26)),
    "364 sleeps to Christmas",
  );
});
