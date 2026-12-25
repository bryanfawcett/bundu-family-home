import assert from "node:assert/strict";
import { test } from "node:test";
import type { FamilyRoomView } from "../../../../lib/family/messages.ts";
import {
  countdownDays,
  countdownFacts,
  familyFacts,
  NEW_YEAR,
  pageOfLink,
  sleepsUntil,
  withLights,
} from "./facts.ts";

const eve = new Date(2026, 11, 31, 23, 30);

test("counts the nights to a day that comes every year", () => {
  assert.equal(sleepsUntil(NEW_YEAR, eve), 1);
  assert.equal(sleepsUntil(NEW_YEAR, new Date(2027, 0, 1, 9)), 0);
  assert.equal(sleepsUntil(NEW_YEAR, new Date(2027, 0, 2)), 364);
});

test("says it in words", () => {
  assert.deepEqual(countdownFacts(NEW_YEAR, eve), {
    sleeps: "1",
    label: "sleep to New Year",
  });
  assert.equal(countdownFacts(NEW_YEAR, new Date(2027, 0, 1)).sleeps, "Today");
});

test("changes at each midnight", () => {
  const [now, midnight, next] = countdownDays(NEW_YEAR, eve);
  assert.equal(now.date, eve);
  assert.deepEqual(midnight.date, new Date(2027, 0, 1));
  assert.equal(midnight.props.sleeps, "Today");
  assert.equal(next.props.sleeps, "364");
});

test("follows the light of the place", () => {
  const noon = new Date("2026-12-25T10:00:00Z");
  const late = new Date("2026-12-31T22:00:00Z");
  const entries = withLights(
    [
      { date: noon, props: { sleeps: "7" } },
      { date: late, props: { sleeps: "Today" } },
    ],
    { lat: -18, lon: 31 },
  );
  assert.deepEqual(
    entries.slice(0, 5).map(({ props }) => props.light),
    ["day", "dusk", "night", "dawn", "day"],
  );
  assert.ok(entries.every(({ date }, i) => !i || date > entries[i - 1].date));
  assert.deepEqual(entries.at(-1), {
    date: late,
    props: { sleeps: "Today", light: "day" },
  });
  assert.equal(entries.at(-2)?.props.sleeps, "7");
});

test("shows the newest notice", () => {
  const notice = (text: string, dateCreated: string) => ({
    text,
    dateCreated,
    author: { id: text, name: `From ${text}` },
  });
  const room = {
    notices: [
      notice("old", "2026-12-01T00:00:00Z"),
      notice("new", "2026-12-02T00:00:00Z"),
    ],
  } as unknown as FamilyRoomView;
  assert.equal(familyFacts(room, "").notice, "new");
  assert.equal(familyFacts(room, "").from, "From new");
  assert.equal(familyFacts(null, "").notice, "");
});

test("opens only pages that widgets lead to", () => {
  assert.equal(pageOfLink("family.bundu.home://open/call"), "call");
  assert.equal(pageOfLink("family.bundu.home://open/other"), undefined);
  assert.equal(pageOfLink("family.bundu.home://signed-in?code=1"), undefined);
  assert.equal(pageOfLink(null), undefined);
});
