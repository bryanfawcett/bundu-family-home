import { halfText, timeText, type ClockFormat } from "../apple/clock.ts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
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

/** The time today, and the day as well for anything older. */
export function sentAt(
  dateCreated: string,
  format: ClockFormat,
  now: Date,
): string {
  const sent = new Date(dateCreated);
  const half = format === "12h" ? ` ${halfText(sent)}` : "";
  const time = timeText(sent, format) + half;
  if (sent.toDateString() === now.toDateString()) return time;
  return `${DAYS[sent.getDay()]} ${sent.getDate()} ${MONTHS[sent.getMonth()]}, ${time}`;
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
