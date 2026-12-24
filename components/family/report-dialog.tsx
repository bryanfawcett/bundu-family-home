"use client";

import { useState } from "react";
import { BUTTON } from "@/components/ui/styles";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { siteConfig } from "@/lib/data/site";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyMessage } from "@/lib/family/messages";

/** Asks the parents to look at a message, and says who else can help. */
export function ReportDialog({
  message,
  onClose,
}: {
  message: FamilyMessage;
  onClose: () => void;
}) {
  const act = useFamilyAction();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  const report = () => {
    setSending(true);
    act("POST", "reports", { kind: message.kind, id: message.id })
      .then(onClose)
      .catch((error: Error) => {
        setProblem(error.message);
        setSending(false);
      });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby="report-title"
      className="max-w-md border-border bg-card text-lg leading-normal text-foreground"
    >
      <DialogContent className="space-y-4">
        <h2 id="report-title" className="text-2xl">
          Tell a parent about this?
        </h2>
        <p>
          The parents in your family will see this message and that you reported
          it. You won&apos;t see the message any more. {message.author.name}{" "}
          isn&apos;t told.
        </p>
        <p>
          If it is about a parent, talk to another grown-up you trust. You can
          also write to{" "}
          <a
            href={`mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent("Reporting a message")}`}
            className="font-semibold text-primary underline"
          >
            {siteConfig.supportEmail}
          </a>
          , the people who make this app.
        </p>
        <div role="alert" className="text-base text-destructive">
          {problem}
        </div>
        <div className="flex flex-wrap gap-[9px]">
          <button
            type="button"
            onClick={report}
            disabled={sending}
            className={`${BUTTON.primary} flex-1`}
          >
            Report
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
