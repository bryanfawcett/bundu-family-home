import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULTS, readPreferences } from "./preferences.ts";

test("starts from the family defaults", () => {
  for (const raw of [undefined, null, "", "not json", "null", 4]) {
    assert.deepEqual(readPreferences(raw), DEFAULTS);
  }
  // A seasonal look and the news are only ever chosen.
  assert.equal(DEFAULTS.theme, "mzizi");
  assert.equal(DEFAULTS.news, false);
});

test("keeps what was chosen", () => {
  const chosen = {
    ...DEFAULTS,
    theme: "african-christmas",
    clockFormat: "24h",
    screenSaver: false,
    place: { lat: -17.83, lon: 31.05, name: "Harare", source: "manual" },
  };
  assert.deepEqual(readPreferences(JSON.stringify(chosen)), chosen);
});

test("keeps every theme it can draw, and the family's own", () => {
  for (const theme of ["northern-christmas", "new-year", "family:abc"]) {
    assert.equal(readPreferences(JSON.stringify({ theme })).theme, theme);
  }
});

test("drops what it can't use", () => {
  const odd = { theme: "gone", clockFormat: 3, news: "yes", place: { lat: 1 } };
  assert.deepEqual(readPreferences(JSON.stringify(odd)), DEFAULTS);
});

test("keeps a place only roughly, as the website does", () => {
  // Saved by a version from before places had a source.
  const place = { lat: -17.829167, lon: 31.052222, name: "Harare" };
  const saved = readPreferences(JSON.stringify({ place })).place;
  assert.deepEqual(saved, { ...place, lat: -17.83, lon: 31.05 });
});
