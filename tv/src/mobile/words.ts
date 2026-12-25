import { halfText, timeText, type ClockFormat } from "../apple/clock.ts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function clockTime(dateCreated: string, format: ClockFormat): string {
  const sent = new Date(dateCreated);
  const half = format === "12h" ? ` ${halfText(sent)}` : "";
  return timeText(sent, format) + half;
}

/** "8:00 PM" for 20, or "20:00". */
export const hourText = (hour: number, format: ClockFormat) =>
  clockTime(new Date(2026, 0, 1, hour).toISOString(), format);

/** The time today, and the day as well for anything older. */
export function sentAt(
  dateCreated: string,
  format: ClockFormat,
  now: Date,
): string {
  const sent = new Date(dateCreated);
  const time = clockTime(dateCreated, format);
  if (sent.toDateString() === now.toDateString()) return time;
  return `${DAYS[sent.getDay()]} ${sent.getDate()} ${MONTHS[sent.getMonth()]}, ${time}`;
}

/** "Tino is on a call", for the people who aren't. */
export function onCallText([first, ...others]: string[]): string {
  if (others.length === 0) return `${first} is on a call`;
  const rest = others.length === 1 ? others[0] : `${others.length} others`;
  return `${first} and ${rest} are on a call`;
}

/** "Tino, Rudo and Gogo". */
export function namesText(names: string[]): string {
  const last = names.at(-1) ?? "";
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${last}`
    : last;
}

/** Room for two columns: a tablet, but not a phone on its side. */
export const isWide = (width: number, height: number) =>
  width >= 768 && height >= 500;

/** How a 1920x1080 painting covers a screen of any shape, from its middle. */
export function coverScreen(width: number, height: number) {
  return {
    left: (width - 1920) / 2,
    top: (height - 1080) / 2,
    transform: [{ scale: Math.max(width / 1920, height / 1080) }],
  };
}

/** What the app has screens of its own for. */
const APP_PAGES = /^\/(signage|family|calls)?(\/|$)/;

/** Where a link in a page of the website leads, when the app shows that page. */
export function siteStep(
  address: string,
  home: string,
): "stay" | "app" | "sign-in" | "elsewhere" {
  if (address === "about:blank") return "stay";
  if (address !== home && !address.startsWith(`${home}/`)) return "elsewhere";
  const path = address.slice(home.length).split(/[?#]/)[0];
  if (path === "/sign-in") return "sign-in";
  // A page inside the app can't save a file.
  if (path.endsWith(".zip")) return "elsewhere";
  return APP_PAGES.test(path || "/") ? "app" : "stay";
}
