"use client";

import { useState } from "react";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";

interface Row {
  text: string;
  /** What the button does, for a screen reader. */
  label: string;
  query: Record<string, string>;
}

function BlockList({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Row[];
}) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  if (rows.length === 0) return null;

  const unblock = (query: Row["query"]) => {
    setProblem("");
    act("DELETE", `blocks?${new URLSearchParams(query)}`).catch(
      (error: Error) => setProblem(error.message),
    );
  };

  return (
    <SettingsCard title={title} description={description}>
      <div role="alert" className="text-destructive empty:hidden">
        {problem}
      </div>
      <ul className="space-y-3.5">
        {rows.map(({ text, label, query }) => (
          <li key={label} className="flex items-center justify-between gap-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
            <button
              type="button"
              aria-label={label}
              onClick={() => unblock(query)}
              className={`${BUTTON.outline} shrink-0`}
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

/** Who this person has blocked, and for a parent who the others have. */
export function Blocked({ room }: { room: FamilyRoomView }) {
  const { blocked = [], blocks = [], circle } = room;
  return (
    <>
      <BlockList
        title="People you blocked"
        description="You don't see what they write."
        rows={circle
          .filter(({ id }) => blocked.includes(id))
          .map(({ id, name }) => ({
            text: name,
            label: `Unblock ${name}`,
            query: { id },
          }))}
      />
      <BlockList
        title="Who blocked whom"
        description="Something may have happened between them, so talk to them before you undo it."
        rows={blocks.map(({ by, person }) => ({
          text: `${by.name} blocked ${person.name}`,
          label: `Unblock ${person.name} for ${by.name}`,
          query: { id: person.id, by: by.id },
        }))}
      />
    </>
  );
}
