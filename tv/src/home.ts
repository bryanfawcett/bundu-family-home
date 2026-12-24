/** Where the family home lives. The TV app shows this site and nothing else. */
export const HOME_ORIGIN = "https://home.bundu.family";

/** The display. The site sends a TV that isn't signed in to the sign-in code. */
export const START_URL = `${HOME_ORIGIN}/signage`;

/**
 * Google Play does not let a TV app open a browser, and a page from elsewhere
 * must never be able to act as the family home.
 */
export function isHome(url: string): boolean {
  try {
    return new URL(url).origin === HOME_ORIGIN;
  } catch {
    return false;
  }
}

/** The shapes the site sends from lib/signage/tv-app.ts. */
export type HomeMessage =
  | { type: "ready" }
  | { type: "settings"; open: boolean }
  | { type: "keep-awake"; on: boolean };

export function readMessage(raw: string): HomeMessage | null {
  try {
    const message = JSON.parse(raw);
    if (message?.type === "ready") return { type: "ready" };
    if (message?.type === "settings" && typeof message.open === "boolean") {
      return { type: "settings", open: message.open };
    }
    if (message?.type === "keep-awake" && typeof message.on === "boolean") {
      return { type: "keep-awake", on: message.on };
    }
  } catch {
    // Not one of ours.
  }
  return null;
}

/** Two crashes closer together than this mean the page can't run right now. */
const CRASH_WINDOW_MS = 60_000;

/**
 * The TV may close a page to get memory back, and then it is enough to open it
 * again. A page that keeps crashing would leave a black screen that way.
 */
export function keepsCrashing(previous: number | null, now: number): boolean {
  return previous !== null && now - previous < CRASH_WINDOW_MS;
}
