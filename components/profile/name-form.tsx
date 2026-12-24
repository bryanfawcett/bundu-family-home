"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BUTTON, INPUT } from "@/components/ui/settings-parts";
import { MAX_NAME_LENGTH } from "@/lib/family/names";
import { useFamilyStatus } from "@/lib/family/status";
import { useFamilyAction } from "@/lib/family/use-family-room";
import { cn } from "@/lib/utils";

/** One name for the family and for every Mukoko app. */
export function NameForm({
  button,
  onSaved,
}: {
  button: string;
  onSaved: () => void;
}) {
  const act = useFamilyAction();
  const queryClient = useQueryClient();
  const { data: status } = useFamilyStatus();
  /** Null until they type, so the name they have now can still arrive. */
  const [typed, setTyped] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const name = typed ?? status?.name ?? "";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setProblem("");
    try {
      await act("PUT", "name", { name });
      await queryClient.invalidateQueries({ queryKey: ["family-status"] });
      setTyped(null);
      onSaved();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <input
        aria-label="Your name"
        value={name}
        onChange={(event) => setTyped(event.target.value)}
        required
        maxLength={MAX_NAME_LENGTH}
        autoComplete="name"
        className={cn(INPUT, "block w-full text-lg")}
      />
      <div role="alert" className="text-error-text empty:hidden">
        {problem}
      </div>
      <button
        type="submit"
        disabled={saving || !name.trim()}
        className={BUTTON.primary}
      >
        {saving ? "Saving…" : button}
      </button>
    </form>
  );
}
