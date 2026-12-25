"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON, LIST } from "@/components/ui/styles";
import { DELETION, deletionDays } from "@/lib/family/deletion";
import { useFamilyStatus } from "@/lib/family/status";
import { useFamilyAction } from "@/lib/family/use-family-room";

/** What the row in Settings says about it. */
export function useDeletionAsked(): string | undefined {
  const { data } = useFamilyStatus();
  return data?.askedToDelete
    ? `Asked on ${deletionDays(data.askedToDelete).asked}`
    : undefined;
}

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className={LIST}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

export function DeleteAccount() {
  const { data: status, isError, refetch } = useFamilyStatus();
  const act = useFamilyAction();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"read" | "sure" | "done">("read");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (!status) {
    return isError ? (
      <SettingsCard title="This did not load">
        <button
          type="button"
          onClick={() => void refetch()}
          className={BUTTON.outline}
        >
          Try again
        </button>
      </SettingsCard>
    ) : (
      <p role="status">Loading...</p>
    );
  }

  const send = async (method: "POST" | "DELETE") => {
    setBusy(true);
    setProblem("");
    try {
      await act(method, "deletion");
      await queryClient.invalidateQueries({ queryKey: ["family-status"] });
      setStep("done");
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const said = (
    <div role="alert" className="text-destructive empty:hidden">
      {problem}
    </div>
  );

  if (status.askedToDelete) {
    const { asked, doneBy } = deletionDays(status.askedToDelete);
    return (
      <SettingsCard
        key="asked"
        title="We got your request"
        takesFocus={step === "done"}
      >
        <p>
          You asked on {asked}. We delete your account by {doneBy}. Until then
          you can use the app as before, and you can change your mind.
        </p>
        {said}
        <button
          type="button"
          disabled={busy}
          onClick={() => void send("DELETE")}
          className={BUTTON.outline}
        >
          Keep my account
        </button>
      </SettingsCard>
    );
  }

  if (step === "sure") {
    return (
      <SettingsCard key="sure" title="Are you sure?" takesFocus>
        <p>{DELETION.sure}</p>
        {said}
        <div className="flex flex-wrap gap-[9px]">
          <button
            type="button"
            disabled={busy}
            onClick={() => void send("POST")}
            className={BUTTON.destructive}
          >
            Yes, delete my account
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setStep("read")}
            className={BUTTON.outline}
          >
            No, keep it
          </button>
        </div>
      </SettingsCard>
    );
  }

  return (
    <>
      {step === "done" && (
        <SettingsCard key="kept" title="You keep your account" takesFocus>
          <p>We don&apos;t delete anything.</p>
        </SettingsCard>
      )}
      <SettingsCard title="What we delete">
        <Lines lines={DELETION.goes} />
        <p>{DELETION.whole}</p>
      </SettingsCard>
      <SettingsCard title="What stays">
        <Lines lines={DELETION.stays} />
      </SettingsCard>
      <SettingsCard title="How long it takes">
        <p>{DELETION.how}</p>
        <button
          type="button"
          onClick={() => setStep("sure")}
          className={BUTTON.destructive}
        >
          Delete my account
        </button>
      </SettingsCard>
    </>
  );
}
