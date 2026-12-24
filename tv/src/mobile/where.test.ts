import assert from "node:assert/strict";
import test from "node:test";
import { placeAt, sameSpot } from "./where.ts";

const coords = { latitude: -17.82567, longitude: 31.03351, accuracy: 2000 };

test("a position is rounded to about a kilometre before anything uses it", () => {
  assert.deepEqual(placeAt(coords), {
    lat: -17.83,
    lon: 31.03,
    name: "Where you are",
    source: "gps",
  });
});

test("no position, or one that is far too rough, is no place", () => {
  assert.equal(placeAt(undefined), null);
  assert.equal(placeAt({ ...coords, accuracy: 60_000 }), null);
  assert.ok(placeAt({ ...coords, accuracy: null }));
});

test("moving within the same square is the same spot", () => {
  const near = placeAt({ ...coords, latitude: -17.8271 });
  assert.ok(sameSpot(placeAt(coords), near));
  assert.ok(!sameSpot(placeAt(coords), placeAt({ ...coords, latitude: -17 })));
  assert.ok(!sameSpot(null, near));
});
