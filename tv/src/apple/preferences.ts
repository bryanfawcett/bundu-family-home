import {
  isFamilyThemeId,
  type FamilyThemeId,
} from "../../../lib/family-themes/theme.ts";
import {
  approximate,
  type SignageLocation,
} from "../../../lib/signage/location.ts";
import type { ClockFormat } from "./clock";

/** The same built-in looks as the site (lib/themes.ts). */
export const THEMES = [
  { id: "mzizi", name: "Mzizi" },
  { id: "african-christmas", name: "African Christmas" },
  { id: "northern-christmas", name: "Northern Christmas" },
  { id: "new-year", name: "New Year's" },
] as const;

export type BuiltInThemeId = (typeof THEMES)[number]["id"];
export type ThemeId = BuiltInThemeId | FamilyThemeId;

/** An uploaded theme stays chosen, even while the TV can't find it. */
const knownTheme = (id: unknown): ThemeId =>
  isFamilyThemeId(id)
    ? id
    : (THEMES.find((theme) => theme.id === id)?.id ?? DEFAULTS.theme);

/** `source` tells a guess from the internet from someone's own choice. */
export type Place = SignageLocation;

export interface Preferences {
  theme: ThemeId;
  clockFormat: ClockFormat;
  clock: boolean;
  weather: boolean;
  news: boolean;
  /** The family campfire: the chat and the message board. */
  messages: boolean;
  /** Chosen in settings. Null follows where the TV is. */
  place: Place | null;
  screenSaver: boolean;
  keepScreenOn: boolean;
}

/** The same starting point as a TV that shows the site. */
export const DEFAULTS: Preferences = {
  theme: "mzizi",
  clockFormat: "12h",
  clock: true,
  weather: true,
  // Headlines aren't written for children, so an adult turns them on.
  news: false,
  messages: true,
  place: null,
  screenSaver: true,
  keepScreenOn: false,
};

export function isPlace(value: unknown): value is Place {
  const place = value as Place | null;
  return (
    typeof place?.name === "string" &&
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lon)
  );
}

/** Keeps what this version understands of what was saved on the TV. */
export function readPreferences(raw: unknown): Preferences {
  let saved: Record<string, unknown> = {};
  try {
    if (typeof raw === "string") saved = JSON.parse(raw) ?? {};
  } catch {
    // Unreadable, so start again.
  }
  const flag = (key: keyof Preferences) =>
    typeof saved[key] === "boolean"
      ? (saved[key] as boolean)
      : (DEFAULTS[key] as boolean);
  return {
    theme: knownTheme(saved.theme),
    clockFormat: saved.clockFormat === "24h" ? "24h" : "12h",
    clock: flag("clock"),
    weather: flag("weather"),
    news: flag("news"),
    messages: flag("messages"),
    place: isPlace(saved.place) ? approximate(saved.place) : null,
    screenSaver: flag("screenSaver"),
    keepScreenOn: flag("keepScreenOn"),
  };
}
