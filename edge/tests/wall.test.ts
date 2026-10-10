// The wall's small decisions (src/scripts/lib/wall.ts), natively: the
// greeting, night mode's timing, and the burn-in shift's bounds and its
// match with the CSS table in global.css.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  SCHEDULE,
  SHIFT_EVERY_MS,
  SHIFT_MAX_PX,
  SHIFT_POSITIONS,
  clockMinutes,
  greeting,
  isNight,
  minutesAt,
  shiftAt,
} from "../src/scripts/lib/wall";

const m = (h: number, min = 0) => h * 60 + min;

describe("greeting", () => {
  it("follows the screen's hour", () => {
    expect(greeting(4)).toBe("Good night");
    expect(greeting(5)).toBe("Good morning");
    expect(greeting(11)).toBe("Good morning");
    expect(greeting(12)).toBe("Good afternoon");
    expect(greeting(17)).toBe("Good evening");
    expect(greeting(22)).toBe("Good night");
  });
  it("greets by first name, never by email", () => {
    expect(greeting(9, "Tendai Moyo")).toBe("Good morning, Tendai");
    expect(greeting(9, "tendai@example.com")).toBe("Good morning");
    expect(greeting(9, "  ")).toBe("Good morning");
  });
});

describe("night mode", () => {
  const rise = m(5, 41);
  const set = m(18, 12);
  it("auto: from the location's sunset to its sunrise", () => {
    expect(isNight("auto", m(18, 11), rise, set)).toBe(false);
    expect(isNight("auto", m(18, 12), rise, set)).toBe(true);
    expect(isNight("auto", m(23, 59), rise, set)).toBe(true);
    expect(isNight("auto", m(0), rise, set)).toBe(true);
    expect(isNight("auto", m(5, 40), rise, set)).toBe(true);
    expect(isNight("auto", m(5, 41), rise, set)).toBe(false);
    expect(isNight("auto", m(12), rise, set)).toBe(false);
  });
  it("auto falls back to the schedule without sun times", () => {
    expect(isNight("auto", m(21, 59), null, null)).toBe(false);
    expect(isNight("auto", SCHEDULE.from, null, null)).toBe(true);
    expect(isNight("auto", m(5, 59), null, set)).toBe(true);
    // Nonsense sun times (sunset before sunrise) use the schedule too.
    expect(isNight("auto", m(12), set, rise)).toBe(false);
  });
  it("schedule: 22:00 to 06:00; off: never", () => {
    expect(isNight("schedule", m(22), rise, set)).toBe(true);
    expect(isNight("schedule", m(6), rise, set)).toBe(false);
    expect(isNight("schedule", m(19), rise, set)).toBe(false);
    for (const t of [m(0), m(3), m(23)]) {
      expect(isNight("off", t, rise, set)).toBe(false);
    }
  });
  it("reads the location's clock, not the screen's", () => {
    // 16:30Z is 18:30 in Harare (UTC+2): after sunset there.
    const at = Date.UTC(2026, 9, 9, 16, 30);
    expect(minutesAt(at, 7_200)).toBe(m(18, 30));
    expect(isNight("auto", minutesAt(at, 7_200), rise, set)).toBe(true);
    expect(minutesAt(at, 0)).toBe(m(16, 30));
    expect(minutesAt(Date.UTC(2026, 9, 9, 23, 30), 28_800)).toBe(m(7, 30));
    expect(minutesAt(Date.UTC(2026, 9, 9, 1), -18_000)).toBe(m(20));
  });
  it("reads clock strings", () => {
    expect(clockMinutes("05:41")).toBe(m(5, 41));
    expect(clockMinutes("7:05")).toBe(m(7, 5));
    for (const bad of ["24:00", "12:60", "x", "", null, 3]) {
      expect(clockMinutes(bad)).toBeNull();
    }
  });
});

describe("burn-in shift", () => {
  it("walks nine positions a few px apart, never past the bound", () => {
    expect(SHIFT_POSITIONS).toBe(9);
    expect(SHIFT_EVERY_MS).toBe(180_000);
    const seen = new Set<string>();
    for (let i = 0; i < SHIFT_POSITIONS * 3; i++) {
      const { x, y } = shiftAt(i);
      expect(Math.abs(x)).toBeLessThanOrEqual(SHIFT_MAX_PX);
      expect(Math.abs(y)).toBeLessThanOrEqual(SHIFT_MAX_PX);
      seen.add(`${x},${y}`);
      // Each move is one step: never a jump across the grid.
      const n = shiftAt(i + 1);
      expect(Math.abs(n.x - x) + Math.abs(n.y - y)).toBeLessThanOrEqual(6);
    }
    expect(seen.size).toBe(9);
    expect(shiftAt(-1)).toEqual(shiftAt(8));
  });
  it("matches the CSS table in global.css", () => {
    const css = readFileSync("src/styles/global.css", "utf8");
    for (let i = 0; i < SHIFT_POSITIONS; i++) {
      const rule = new RegExp(
        `\\.signage\\[data-shift="${i}"\\] \\{\\s*--shift-x: (-?\\d+)px;\\s*--shift-y: (-?\\d+)px;`,
      ).exec(css);
      expect(rule, `data-shift=${i}`).not.toBeNull();
      expect({ x: Number(rule![1]), y: Number(rule![2]) }).toEqual(shiftAt(i));
    }
  });
});
