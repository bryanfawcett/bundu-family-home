"use client";

import { countdownText } from "@/lib/christmas";
import { useToday } from "@/lib/hooks/use-today";

export function ChristmasCountdown() {
  const today = useToday();
  // Hold the line open so the clock does not jump when the date arrives.
  return <>{today ? countdownText(today) : "\u00A0"}</>;
}
