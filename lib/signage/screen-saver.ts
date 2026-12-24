import { DEFAULT_THEME, type ThemeId } from "@/lib/themes";

/** Many TVs start their own screen saver after five minutes, so be earlier. */
export const SAVER_AFTER_MS = 4 * 60_000;

/** Then the TV may go to sleep, as it would without a screen saver. */
export const HOLD_SCREEN_MS = 2 * 60 * 60_000;

/** The normal look has no scenery of its own, so it borrows the savanna. */
export function saverScene(theme: ThemeId): ThemeId {
  return theme === DEFAULT_THEME ? "african-christmas" : theme;
}

/** Where the clock rests each minute, so that it never marks the screen. */
const CLOCK_PLACES = [
  "left-[6%] top-[7%]",
  "right-[6%] top-[7%]",
  "right-[6%] bottom-[7%]",
  "left-[6%] bottom-[7%]",
];

export function clockPlace(now: Date): string {
  return CLOCK_PLACES[now.getMinutes() % CLOCK_PLACES.length];
}
