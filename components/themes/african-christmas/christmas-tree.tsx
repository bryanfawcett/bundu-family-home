"use client";

import { isSeason } from "@/lib/christmas";
import { useToday } from "@/lib/hooks/use-today";
import { seasonScore, useQuestStore } from "@/lib/stores/quest-store";
import { Baobab } from "./baobab";
import { QuestPanel } from "./quest-panel";

/** The family baobab, wearing this season's ornaments. */
export function ChristmasTree() {
  const today = useToday();
  const done = useQuestStore((s) => s.done);
  if (!today) return null;
  return <Baobab ornaments={seasonScore(done, today).finished} />;
}

/** The day's quests. Upright screens have room for the tree here as well. */
export function ChristmasQuests() {
  const today = useToday();
  if (!today) return null;

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="min-h-0 flex-1 landscape:hidden">
        <ChristmasTree />
      </div>
      {isSeason(today) && <QuestPanel today={today} />}
    </div>
  );
}
