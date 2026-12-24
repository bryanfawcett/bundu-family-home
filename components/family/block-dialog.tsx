"use client";

import { useState } from "react";
import { BUTTON } from "@/components/ui/styles";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useFamilyAction } from "@/lib/family/use-family-room";

/** Says what blocking someone does, before it happens. */
export function BlockDialog({
  person,
  onClose,
}: {
  person: { id: string; name: string };
  onClose: () => void;
}) {
  const act = useFamilyAction();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const { id, name } = person;

  const block = () => {
    setSaving(true);
    act("POST", "blocks", { id })
      .then(onClose)
      .catch((error: Error) => {
        setProblem(error.message);
        setSaving(false);
      });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby="block-title"
      className="max-w-md border-border bg-card text-lg leading-normal text-foreground"
    >
      <DialogContent className="space-y-4">
        <h2 id="block-title" className="text-2xl">
          Block {name}?
        </h2>
        <p>
          You won&apos;t see anything {name} writes. {name} isn&apos;t told, and
          can still read what you write to the family.
        </p>
        <p>
          The parents in your family can see that you blocked {name}, and can
          undo it. So can you, under People.
        </p>
        <div role="alert" className="text-destructive empty:hidden">
          {problem}
        </div>
        <div className="flex flex-wrap gap-[9px]">
          <button
            type="button"
            onClick={block}
            disabled={saving}
            className={`${BUTTON.primary} flex-1`}
          >
            Block
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`${BUTTON.outline} flex-1`}
          >
            Go back
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
