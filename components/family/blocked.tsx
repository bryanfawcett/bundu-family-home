"use client";

import { useState } from "react";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";

/** Who this person has blocked, and for a parent who the others have. */
export function Blocked({ room }: { room: FamilyRoomView }) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const { blocked = [], blocks = [], circle } = room;
  const mine = circle.filter(({ id }) => blocked.includes(id));

  const unblock = (id: string) => {
    setProblem("");
    act("DELETE", `blocks?id=${encodeURIComponent(id)}`).catch((error: Error) =>
      setProblem(error.message),
    );
  };

  return (
    <>
      {mine.length > 0 && (
        <SettingsCard
          title="People you blocked"
          description="You don't see what they write."
        >
          <div role="alert" className="text-destructive empty:hidden">
            {problem}
          </div>
          <ul className="space-y-3.5">
            {mine.map(({ id, name }) => (
              <li key={id} className="flex items-center justify-between gap-3">
                {name}
                <button
                  type="button"
                  aria-label={`Unblock ${name}`}
                  onClick={() => unblock(id)}
                  className={BUTTON.outline}
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </SettingsCard>
      )}
      {blocks.length > 0 && (
        <SettingsCard
          title="Who blocked whom"
          description="Something may have happened between them. Only the person who blocked can undo it."
        >
          <ul className="space-y-3.5">
            {blocks.map(({ by, person }) => (
              <li key={`${by} ${person}`}>
                {by} blocked {person}
              </li>
            ))}
          </ul>
        </SettingsCard>
      )}
    </>
  );
}
