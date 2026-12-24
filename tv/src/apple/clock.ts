import type { Countdown } from "../../../lib/family-themes/theme";

export type ClockFormat = "12h" | "24h";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function timeText(now: Date, format: ClockFormat): string {
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const hours = now.getHours();
  return format === "24h"
    ? `${String(hours).padStart(2, "0")}:${minutes}`
    : `${hours % 12 || 12}:${minutes}`;
}

/** Beside the time on a 12-hour clock. */
export const halfText = (now: Date) => (now.getHours() < 12 ? "AM" : "PM");

/** When it needs two lines, the month and the day stay together. */
export function dateText(now: Date): string {
  return `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]}\u00a0${now.getDate()}`;
}

export const CHRISTMAS: Countdown = {
  month: 12,
  day: 25,
  to: "Christmas",
  greeting: "It's Christmas Day!",
};

/** Counted in calendar days, so an hour's clock change can't shift it. */
export function countdownText(countdown: Countdown, now: Date): string {
  const { month, day, to, greeting } = countdown;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let date = Date.UTC(now.getFullYear(), month - 1, day);
  if (today > date) date = Date.UTC(now.getFullYear() + 1, month - 1, day);
  const sleeps = (date - today) / 86_400_000;
  if (sleeps === 0) return greeting;
  return `${sleeps} ${sleeps === 1 ? "sleep" : "sleeps"} to ${to}`;
}
