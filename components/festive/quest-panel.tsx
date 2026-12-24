"use client";

import type { KeyboardEvent } from "react";
import { Check, Star } from "lucide-react";
import { isSeason, questsFor, rankFor } from "@/lib/christmas";
import { useToday } from "@/lib/hooks/use-today";
import { questKey, seasonScore, useQuestStore } from "@/lib/stores/quest-store";
import { cn } from "@/lib/utils";

/** Let a TV remote's up and down keys move between the quests. */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (current === -1) return;
  event.preventDefault();
  const step = event.key === "ArrowDown" ? 1 : -1;
  buttons[(current + step + buttons.length) % buttons.length].focus();
}

export function QuestPanel({ compact = false }: { compact?: boolean }) {
  const today = useToday();
  const done = useQuestStore((s) => s.done);
  const toggleQuest = useQuestStore((s) => s.toggleQuest);

  if (!today) return null;

  if (!isSeason(today)) {
    return (
      <p className="panel px-5 py-4 font-bold text-muted-foreground">
        Family quests return on 1 December.
      </p>
    );
  }

  const { stars } = seasonScore(done, today);
  const rank = rankFor(stars);

  return (
    <section
      aria-label="Family quests"
      className={cn("panel pointer-events-auto", compact ? "p-3" : "p-5")}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className={cn("font-display", compact ? "text-xl" : "text-3xl")}>
          {rank.name}
        </h2>
        <p className="flex items-center gap-1.5 font-display text-xl text-mango">
          <Star aria-hidden="true" className="h-5 w-5 fill-current" />
          {stars} {stars === 1 ? "star" : "stars"}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={rank.next ? `Progress to ${rank.next}` : "Top rank reached"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(rank.progress * 100)}
        className="mt-2 h-3.5 overflow-hidden rounded-full bg-background"
      >
        <div
          className="h-full rounded-full bg-mango transition-[width] duration-700"
          style={{ width: `${rank.progress * 100}%` }}
        />
      </div>
      {!compact && (
        <p className="mt-2 text-sm text-muted-foreground">
          {rank.next
            ? `${rank.starsToNext} more to reach ${rank.next}`
            : "Top rank. The whole tree is yours."}
        </p>
      )}
      <ul
        onKeyDown={moveFocus}
        className={cn("flex flex-col", compact ? "mt-2 gap-1.5" : "mt-5 gap-3")}
      >
        {questsFor(today).map((quest) => {
          const finished = done.includes(questKey(today, quest.id));
          return (
            <li key={quest.id}>
              <button
                type="button"
                aria-pressed={finished}
                onClick={() => toggleQuest(today, quest.id)}
                className={cn(
                  "quest flex w-full items-center gap-3 text-left font-bold",
                  compact
                    ? "min-h-9 px-2.5 py-1 text-sm leading-tight"
                    : "min-h-14 px-4 py-2 text-base",
                )}
              >
                <span
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-full border-2",
                    compact ? "h-5 w-5" : "h-7 w-7",
                    finished
                      ? "border-leaf-bright bg-leaf-bright text-background"
                      : "border-muted-foreground",
                  )}
                >
                  {finished && (
                    <Check
                      aria-hidden="true"
                      strokeWidth={4}
                      className="h-3.5 w-3.5"
                    />
                  )}
                </span>
                <span className={cn("flex-1", finished && "opacity-60")}>
                  {quest.title}
                </span>
                <span className="font-display text-mango">+{quest.stars}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
