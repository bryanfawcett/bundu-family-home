import assert from "node:assert/strict";
import { test } from "node:test";
import { movementFrames } from "./family-movement.ts";

test("moves only the parts that a step mentions", () => {
  const frames = movementFrames({
    seconds: 2,
    steady: true,
    steps: [
      { at: 0, show: 0 },
      { at: 50, x: 30 },
      { at: 100, show: 1 },
    ],
  });
  assert.deepEqual(frames, {
    x: [
      [0, 0],
      [0.5, 30],
      [1, 0],
    ],
    show: [
      [0, 0],
      [1, 1],
    ],
  });
});

test("goes there and back in one turn, slowing at both ends", () => {
  const { lean = [] } = movementFrames({
    seconds: 7,
    back: true,
    steps: [
      { at: 0, lean: -1 },
      { at: 100, lean: 1 },
    ],
  });
  assert.deepEqual(lean[0], [0, -1]);
  assert.deepEqual(lean[6], [0.5, 1]);
  assert.deepEqual(lean.at(-1), [1, -1]);
  // Time only goes forwards, or the TV refuses the movement.
  assert.ok(lean.every(([at], i) => i === 0 || at > lean[i - 1][0]));
  assert.ok(lean[1][1] + 1 < lean[3][1] - lean[2][1]);
});
