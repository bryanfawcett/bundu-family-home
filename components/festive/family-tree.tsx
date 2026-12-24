"use client";

import { countdownText } from "@/lib/christmas";
import { useToday } from "@/lib/hooks/use-today";
import { seasonScore, useQuestStore } from "@/lib/stores/quest-store";
import { Baobab } from "./baobab";

/** The baobab, dressed with this season's finished quests. */
export function FamilyTree({ className }: { className?: string }) {
  const today = useToday();
  const done = useQuestStore((s) => s.done);
  return (
    <Baobab
      ornaments={today ? seasonScore(done, today).finished : 0}
      className={className}
    />
  );
}

export function Countdown() {
  const today = useToday();
  // Hold the line open so the page does not jump when the date arrives.
  return <>{today ? countdownText(today) : "\u00A0"}</>;
}
