// The wall's small decisions, pure so they are tested natively
// (tests/wall.test.ts): the greeting, when night mode is on, and the
// burn-in shift cycle. No DOM, no storage.

/** "Good morning" by the screen's own hour (0–23). */
export function greeting(hour: number, name = ""): string {
  const part =
    hour >= 5 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 17
        ? "Good afternoon"
        : hour >= 17 && hour < 22
          ? "Good evening"
          : "Good night";
  const first = name.trim().split(/\s+/)[0] ?? "";
  // An email is not a name to greet by.
  return first && !first.includes("@") ? `${part}, ${first}` : part;
}

export type NightMode = "auto" | "schedule" | "off";

/** The schedule's night: 22:00 to 06:00, in minutes of the day. */
export const SCHEDULE = { from: 22 * 60, to: 6 * 60 } as const;

/** "05:41" → minutes of the day, or null. */
export function clockMinutes(v: unknown): number | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/**
 * Whether the wall is in night mode at `now` (minutes of the day on the
 * location's clock). `auto`: from today's sunset to sunrise there, or the
 * schedule when the weather has no sun times; `schedule`: 22:00 to 06:00;
 * `off`: never.
 */
export function isNight(
  mode: NightMode,
  now: number,
  sunrise: number | null,
  sunset: number | null,
): boolean {
  if (mode === "off") return false;
  const useSun =
    mode === "auto" && sunrise !== null && sunset !== null && sunrise < sunset;
  const from = useSun ? sunset! : SCHEDULE.from;
  const to = useSun ? sunrise! : SCHEDULE.to;
  return now >= from || now < to;
}

/** Minutes of the day at `unixMs` for a UTC offset in seconds. */
export function minutesAt(unixMs: number, offsetSeconds: number): number {
  const m = Math.floor((unixMs / 1000 + offsetSeconds) / 60);
  return ((m % 1440) + 1440) % 1440;
}

/**
 * Burn-in protection: the frame moves to one of nine positions, a 3 × 3
 * grid STEP px apart, every SHIFT_EVERY_MS. The order walks the grid so
 * each move is one step. global.css holds the same table
 * (`[data-shift="n"]`), and a test keeps the two equal.
 */
export const SHIFT_STEP_PX = 3;
export const SHIFT_MAX_PX = 4;
export const SHIFT_EVERY_MS = 3 * 60 * 1000;
const ORDER: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
export const SHIFT_POSITIONS = ORDER.length;

export function shiftAt(i: number): { x: number; y: number } {
  const [x, y] = ORDER[((i % ORDER.length) + ORDER.length) % ORDER.length];
  return { x: x * SHIFT_STEP_PX, y: y * SHIFT_STEP_PX };
}
