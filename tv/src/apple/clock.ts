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

export function dateText(now: Date): string {
  return `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;
}

/** Counted in calendar days, so an hour's clock change can't shift it. */
export function christmasText(now: Date): string {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let christmas = Date.UTC(now.getFullYear(), 11, 25);
  if (today > christmas) christmas = Date.UTC(now.getFullYear() + 1, 11, 25);
  const sleeps = (christmas - today) / 86_400_000;
  if (sleeps === 0) return "It's Christmas Day!";
  return sleeps === 1
    ? "1 sleep to Christmas"
    : `${sleeps} sleeps to Christmas`;
}
