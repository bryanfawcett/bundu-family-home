"use client";

import { useState, type FormEvent } from "react";
import { PageBody } from "@/components/layout/reading-page";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON, INPUT, LIST } from "@/components/ui/styles";
import { useFamilyAction } from "@/lib/family/use-family-room";
import { PROFILE_PATH } from "@/components/settings/sections";
import { MAX_NAME_LENGTH } from "@/lib/family/names";
import { useFamilyStatus } from "@/lib/family/status";
import { hasRudeWord } from "@/lib/family/word-filter";
import { FamilyStatusCards } from "./family-status";

/** Asked once, before someone joins. It also says how to stay safe. */
export function JoinForm() {
  const act = useFamilyAction();
  const { data: status } = useFamilyStatus();
  const known = status?.name;
  const [typed, setName] = useState("");
  const name = known ?? typed;
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (hasRudeWord(name)) return setProblem("Choose another name.");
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
    <PageBody title={known ? `Hello, ${known}` : "What is your name?"}>
      <form onSubmit={submit} className="space-y-5">
        <SettingsCard>
          <div className="space-y-2 py-3">
            {known ? (
              <p>
                Your family sees this name beside what you write. You can{" "}
                <a
                  href={`${PROFILE_PATH}#name`}
                  className="font-semibold text-primary underline"
                >
                  change it
                </a>
                .
              </p>
            ) : (
              <>
                <label htmlFor="family-name" className="block font-medium">
                  Your name
                </label>
                <input
                  id="family-name"
                  autoComplete="name"
                  maxLength={MAX_NAME_LENGTH}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={`${INPUT} w-full`}
                />
              </>
            )}
            <div role="alert" className="text-destructive empty:hidden">
              {problem}
            </div>
          </div>
        </SettingsCard>
        <SettingsCard title="Before you write">
          <ul className={LIST}>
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
        </SettingsCard>
        <button
          type="submit"
          disabled={!status || !name.trim() || saving}
          className={`${BUTTON.primary} w-full`}
        >
          I agree, let me in
        </button>
      </form>
      <FamilyStatusCards />
    </PageBody>
  );
}
