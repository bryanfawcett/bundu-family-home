"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useFamilyAction } from "@/lib/family/use-family-room";
import { MAX_NAME_LENGTH } from "@/lib/family/messages";

/** Asked once, before someone joins. It also says how to stay safe. */
export function JoinForm() {
  const act = useFamilyAction();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setProblem("");
    try {
      await act("POST", "join", { name });
    } catch (error) {
      setProblem((error as Error).message);
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto w-full max-w-lg space-y-6 p-6 text-lg leading-normal"
    >
      <h2 className="text-2xl">What does your family call you?</h2>
      <div>
        <label htmlFor="family-name" className="mb-2 block">
          Your name
        </label>
        <input
          id="family-name"
          autoComplete="given-name"
          maxLength={MAX_NAME_LENGTH}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-12 w-full rounded-lg border border-stone-500 bg-card px-4 outline-none focus:ring-2 focus:ring-ring"
        />
        <div role="alert" className="mt-2 text-base text-error-text">
          {problem}
        </div>
      </div>
      <div className="rounded-xl bg-purple-100 p-5">
        <h3 className="text-xl">Before you write</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Everyone in your family here can read it, on the TV too.</li>
          <li>Never write passwords, your address or where you are.</li>
          <li>
            Be kind. Nothing rude, frightening or hurtful. Parents remove it,
            and can turn off your writing.
          </li>
          <li>Ask before you write about someone else.</li>
          <li>
            If something upsets you, press the message, then Report. Tell a
            grown-up you trust as well.
          </li>
        </ul>
      </div>
      <Button
        type="submit"
        disabled={!name.trim() || saving}
        className="w-full text-lg"
      >
        I agree, let me in
      </Button>
    </form>
  );
}
