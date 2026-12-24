import { differenceInCalendarDays } from "date-fns";
import { parseDay } from "@/lib/christmas";
import type { Countdown } from "./theme";

/** The line under the date, for a "yyyy-MM-dd" on this device's calendar. */
export function countdownText(countdown: Countdown, today: string): string {
  const now = parseDay(today);
  const { month, day, to, greeting } = countdown;
  // 29 February falls on 1 March in most years, as Date works it out.
  let date = new Date(now.getFullYear(), month - 1, day);
  if (date < now) date = new Date(now.getFullYear() + 1, month - 1, day);
  const sleeps = differenceInCalendarDays(date, now);
  if (sleeps === 0) return greeting;
  return `${sleeps} ${sleeps === 1 ? "sleep" : "sleeps"} to ${to}`;
}
