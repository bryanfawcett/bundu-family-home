"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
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
    <li className="space-y-3 rounded-xl border border-border bg-card p-4">
      <p>
        {names.format(by)} reported a message from {author}.
      </p>
      {message && (
        <MessagePhoto message={message} className="max-h-60 rounded-xl" />
      )}
      <p className="whitespace-pre-wrap rounded-xl bg-muted px-3.5 py-2 [overflow-wrap:anywhere]">
        {message?.text ??
          `It isn't among the latest messages any more. It may be older, or ${author} removed it.`}
      </p>
      <div className="flex flex-wrap gap-[9px]">
        {message && (
          <Button
            variant="destructive"
            onClick={() => attempt(`messages?kind=${kind}&id=${messageId}`)}
            className="text-base"
          >
            Remove for everyone
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => attempt(`reports?id=${messageId}`)}
          className="text-base"
        >
          {message ? "Leave it" : "Done"}
        </Button>
      </div>
      <div role="alert" className="text-base text-destructive">
        {problem}
      </div>
    </li>
  );
}

/** Messages that someone asked their parents to look at. */
export function Reported({ room }: { room: FamilyRoomView }) {
  if (!room.reports?.length) return null;
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">Reported messages</h2>
      <ul className="space-y-3">
        {room.reports.map((report) => (
          <ReportedMessage key={report.messageId} report={report} room={room} />
        ))}
      </ul>
    </section>
  );
}
