import type { Movement, Step } from "../../../lib/family-themes/theme";

type Part = Exclude<keyof Step, "at">;
export type Frames = [at: number, value: number][];

/** What a part is where no step mentions it. `show` has no such value. */
const AT_REST: Partial<Record<Part, number>> = {
  x: 0,
  y: 0,
  turn: 0,
  lean: 0,
  scale: 1,
};
const PARTS: Part[] = ["x", "y", "turn", "lean", "scale", "show"];
const PIECES = 6;

/** CSS's ease-in-out, near enough. */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * A movement's keyframes, from 0 to 1, for each part that it moves. The TV can
 * only move at one speed between two keyframes, so easing takes several. A
 * movement that plays backwards too gets both ways in one turn.
 */
export function movementFrames({
  steps,
  steady,
  back,
}: Movement): Partial<Record<Part, Frames>> {
  const result: Partial<Record<Part, Frames>> = {};
  for (const part of PARTS) {
    if (!steps.some((step) => step[part] !== undefined)) continue;
    // Light keeps going from one step that sets it to the next that does.
    const set = steps
      .filter((step) => part !== "show" || step.show !== undefined)
      .map(({ at, ...step }): [number, number] => [
        at / 100,
        step[part] ?? AT_REST[part] ?? 1,
      ]);
    const first = set[0];
    const last = set[set.length - 1];
    if (first[0] > 0) set.unshift([0, AT_REST[part] ?? 1]);
    if (last[0] < 1) set.push([1, AT_REST[part] ?? 1]);

    const pieces = steady ? 1 : PIECES;
    const once: Frames = [set[0]];
    for (let i = 1; i < set.length; i++) {
      const [from, start] = set[i - 1];
      const [to, end] = set[i];
      if (to === from) continue;
      for (let n = 1; n <= pieces; n++) {
        once.push([
          from + ((to - from) * n) / pieces,
          start + (end - start) * (steady ? 1 : ease(n / pieces)),
        ]);
      }
    }
    result[part] = back
      ? [
          ...once.map(([at, value]): [number, number] => [at / 2, value]),
          ...once
            .slice(0, -1)
            .reverse()
            .map(([at, value]): [number, number] => [1 - at / 2, value]),
        ]
      : once;
  }
  return result;
}
