"use client";

import { Check, Star } from "@/components/ui/icons";
import { questsFor, rankFor } from "@/lib/christmas";
import { questKey, seasonScore, useQuestStore } from "@/lib/stores/quest-store";
import { cn } from "@/lib/utils";

/** Three things to do together today. A remote reaches each one as a row. */
export function QuestPanel({ today }: { today: string }) {
  const done = useQuestStore((s) => s.done);
  const toggleQuest = useQuestStore((s) => s.toggleQuest);
  const { stars } = seasonScore(done, today);
  const rank = rankFor(stars);

  return (
    <section
      aria-label="Family quests"
      className="pointer-events-auto shrink-0 rounded-xl bg-display-panel p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="text-lg font-semibold">
          {rank.name}
          {rank.next && (
            <span className="ml-2 text-sm font-normal text-display-muted">
              {rank.starsToNext} to {rank.next}
            </span>
          )}
        </h2>
        <p className="flex items-center gap-1.5 whitespace-nowrap text-lg font-semibold text-display-accent">
          <Star aria-hidden="true" className="h-5 w-5 fill-current" />
          {stars} {stars === 1 ? "star" : "stars"}
        </p>
      </div>
      <ul className="mt-2.5 flex flex-col gap-2.5">
        {questsFor(today).map((quest) => {
          const finished = done.includes(questKey(today, quest.id));
          return (
            <li key={quest.id}>
              <button
                type="button"
                data-remote-row
                aria-pressed={finished}
                onClick={() => toggleQuest(today, quest.id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-full bg-stone-800 px-4 py-2 text-left text-base leading-tight text-stone-50 outline-none focus:ring-4 focus:ring-(--mango)"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                    finished
                      ? "border-(--mango) bg-(--mango) text-stone-950"
                      : "border-stone-300",
                  )}
                >
                  {finished && <Check strokeWidth={4} className="h-4 w-4" />}
                </span>
                <span className="flex-1">{quest.title}</span>
                <span className="font-semibold text-display-accent">
                  +{quest.stars}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
