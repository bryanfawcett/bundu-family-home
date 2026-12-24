/**
 * The New Year's countdown. It uses the device's own clock and time zone. The
 * Apple TV app shares this file, so it can't import packages.
 */

/** People still greet each other with it through the first week. */
const GREETING_DAYS = 7;

export type NewYear =
  | { kind: "greeting"; year: number }
  | { kind: "countdown"; year: number };

export function newYearAt(now: Date): NewYear {
  const year = now.getFullYear();
  return now.getMonth() === 0 && now.getDate() <= GREETING_DAYS
    ? { kind: "greeting", year }
    : { kind: "countdown", year: year + 1 };
}

export function sleepsToNewYear(now: Date): number {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
  // Counted in UTC, where every day is 24 hours long.
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, month, day)) / 86_400_000;
}

/** What the big countdown shows: sleeps, then the clock, then the last minute. */
export function countdownAt(now: Date): { value: string; label: string } {
  const year = now.getFullYear() + 1;
  const sleeps = sleepsToNewYear(now);
  if (sleeps > 1) return { value: `${sleeps}`, label: `sleeps to ${year}` };

  const midnight = new Date(year, 0, 1).getTime();
  const seconds = Math.ceil((midnight - now.getTime()) / 1000);
  if (seconds <= 60) return { value: `${seconds}`, label: `to ${year}` };

  const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return {
    value: `${two(seconds / 3600)}:${two((seconds / 60) % 60)}:${two(seconds % 60)}`,
    label: `to ${year}`,
  };
}

/** The big fireworks run for the first hour of the year. */
export function isFireworksHour(now: Date): boolean {
  return now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0;
}
