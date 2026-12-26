import type { FamilyRoomView } from "../../../../lib/family/messages";
import {
  lightAt,
  type Light,
  type Place,
} from "../../../../lib/signage/daylight.ts";

/**
 * What the widgets and the call activity show. They draw outside the app, so
 * they get finished words and never look anything up.
 */

/** A day this phone counts down to, every year. The month counts from 1. */
export interface FamilyDay {
  name: string;
  month: number;
  day: number;
}

/** The scene behind the words. */
export interface SceneFacts {
  light: Light;
  /** What comes before the name of each picture. */
  pictures: string;
}

export interface FamilyFacts {
  /** Who is on a call, and when the app last knew. */
  calling: string;
  from: string;
  notice: string;
}
export interface WeatherFacts {
  temp: string;
  condition: string;
  range: string;
  place: string;
}
export interface CountdownFacts {
  sleeps: string;
  label: string;
}

export const NEW_YEAR: FamilyDay = { name: "New Year", month: 1, day: 1 };

/** Who is on a call is old news after this. */
export const CALL_FRESH_MS = 15 * 60_000;
const DAY_MS = 86_400_000;
/** iPhones get a week at once, in case nobody opens the app. */
const DAYS_AHEAD = 7;
/** Fewer days of dawns and dusks: a phone draws each picture beforehand. */
const LIGHTS_AHEAD_MS = 3 * DAY_MS;
const LIGHT_STEP_MS = 10 * 60_000;

export const daysIn = (month: number) => new Date(2028, month, 0).getDate();

/** The nights until that day comes round. 0 on the day itself. */
export function sleepsUntil({ month, day }: FamilyDay, now: Date): number {
  // Counted in UTC, where every day is 24 hours long.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYear = Date.UTC(now.getFullYear(), month - 1, day);
  const next =
    thisYear < today
      ? Date.UTC(now.getFullYear() + 1, month - 1, day)
      : thisYear;
  return (next - today) / DAY_MS;
}

export function countdownFacts(day: FamilyDay, now: Date): CountdownFacts {
  const sleeps = sleepsUntil(day, now);
  if (sleeps === 0) return { sleeps: "Today", label: day.name };
  return {
    sleeps: String(sleeps),
    label: `${sleeps === 1 ? "sleep" : "sleeps"} to ${day.name}`,
  };
}

/** Now, and then each midnight. */
export const countdownDays = (day: FamilyDay, now: Date) =>
  Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = i
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
      : now;
    return { date, props: countdownFacts(day, date) };
  });

interface Entry<Facts> {
  date: Date;
  props: Facts;
}

/** The same entries, and one more at each dawn, day, dusk and night. */
export function withLights<Facts>(
  entries: Entry<Facts>[],
  place: Place | null,
): Entry<Facts & { light: Light }>[] {
  const from = entries[0].date.getTime();
  const until = from + LIGHTS_AHEAD_MS;
  const times = new Set(entries.map(({ date }) => date.getTime()));
  // After that nobody has opened the app for days, and day suits any hour.
  const lightOf = (at: number) =>
    at < until ? lightAt(new Date(at), place) : "day";
  for (let at = from + LIGHT_STEP_MS; at <= until; at += LIGHT_STEP_MS) {
    if (lightOf(at) !== lightOf(at - LIGHT_STEP_MS)) times.add(at);
  }
  return [...times]
    .sort((a, b) => a - b)
    .map((at) => {
      const now = entries.filter(({ date }) => date.getTime() <= at).at(-1)!;
      return {
        date: new Date(at),
        props: { ...now.props, light: lightOf(at) },
      };
    });
}

export function familyFacts(
  room: FamilyRoomView | null,
  calling: string,
): FamilyFacts {
  const [newest] = [...(room?.notices ?? [])].sort((a, b) =>
    b.dateCreated.localeCompare(a.dateCreated),
  );
  return {
    calling,
    from: newest?.author.name ?? "",
    notice: newest?.text ?? "",
  };
}

const PAGES = { call: "call", family: "family", home: "home" } as const;
const LINK = "family.bundu.home://open/";

/** The page that a tapped widget asks for. */
export function pageOfLink(url?: string | null) {
  if (!url?.startsWith(LINK)) return undefined;
  return PAGES[url.slice(LINK.length) as keyof typeof PAGES];
}
