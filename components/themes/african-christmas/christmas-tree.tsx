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

/** The day's quests. On an upright phone the tree stands on top of them. */
export function ChristmasQuests() {
  const today = useToday();
  if (!today) return null;

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="-mb-4 min-h-0 flex-1 md:hidden landscape:hidden">
        <ChristmasTree />
      </div>
      {isSeason(today) && <QuestPanel today={today} />}
    </div>
  );
}
