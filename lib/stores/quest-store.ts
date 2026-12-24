import { create } from "zustand";
import { persist } from "zustand/middleware";
import { questById, seasonOf } from "@/lib/christmas";

interface QuestState {
  /** Finished quests as "yyyy-MM-dd:quest-id", kept on this device. */
  done: string[];
  toggleQuest: (day: string, questId: string) => void;
}

export const questKey = (day: string, questId: string) => `${day}:${questId}`;

export const useQuestStore = create<QuestState>()(
  persist(
    (set) => ({
      done: [],
      toggleQuest: (day, questId) =>
        set((state) => {
          const key = questKey(day, questId);
          return {
            done: state.done.includes(key)
              ? state.done.filter((k) => k !== key)
              : [...state.done, key],
          };
        }),
    }),
    { name: "bundu-family-quests", version: 1 },
  ),
);

/** What this season's finished quests add up to. */
export function seasonScore(done: string[], day: string) {
  const season = seasonOf(day);
  const finished = done.filter((key) => seasonOf(key.slice(0, 10)) === season);
  const stars = finished.reduce(
    (sum, key) => sum + (questById(key.slice(11))?.stars ?? 0),
    0,
  );
  return { finished: finished.length, stars };
}
