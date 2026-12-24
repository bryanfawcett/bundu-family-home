"use client";

import { useState } from "react";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView, Report } from "@/lib/family/messages";
import { MessagePhoto } from "./photo";

const names = new Intl.ListFormat("en", { type: "conjunction" });

function ReportedMessage({
  report,
  room,
}: {
  report: Report;
  room: FamilyRoomView;
}) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const { kind, messageId, author, by } = report;
  const message = [...room.chat, ...room.notices].find(
    ({ id }) => id === messageId,
  );

  const attempt = (path: string) =>
    act("DELETE", path).catch((error: Error) => setProblem(error.message));

  return (
    <li className="space-y-3 border-t border-border pt-4 first:border-0 first:pt-0">
      <p>
        {names.format(by)} reported a message from {author}.
      </p>
      {message && (
        <MessagePhoto message={message} className="max-h-60 rounded-xl" />
      )}
      <p className="whitespace-pre-wrap rounded-xl bg-muted px-3.5 py-2 [overflow-wrap:anywhere]">
        {message?.text ??
          `It isn't among the messages you can see. It may be older, you may have blocked ${author}, or ${author} removed it.`}
      </p>
      <div className="flex flex-wrap gap-[9px]">
        {message && (
          <button
            type="button"
            onClick={() => attempt(`messages?kind=${kind}&id=${messageId}`)}
            className={BUTTON.destructive}
          >
            Remove for everyone
          </button>
        )}
        <button
          type="button"
          onClick={() => attempt(`reports?id=${messageId}`)}
          className={BUTTON.outline}
        >
          {message ? "Leave it" : "Done"}
        </button>
      </div>
      <div role="alert" className="text-destructive empty:hidden">
        {problem}
      </div>
    </li>
  );
}

/** Messages that someone asked their parents to look at. */
export function Reported({ room }: { room: FamilyRoomView }) {
  if (!room.reports?.length) return null;
  return (
    <SettingsCard title="Reported messages">
      <ul className="space-y-3">
        {room.reports.map((report) => (
          <ReportedMessage key={report.messageId} report={report} room={room} />
        ))}
      </ul>
    </SettingsCard>
  );
}
