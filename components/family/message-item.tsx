"use client";

import { useState } from "react";
import { format, isToday } from "date-fns";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyMessage, FamilyRoomView } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

export function messageTime(message: FamilyMessage) {
  const date = new Date(message.dateCreated);
  return format(date, isToday(date) ? "HH:mm" : "EEE d MMM, HH:mm");
}

/** One chat message or notice. Links in it are only text, never clickable. */
export function MessageItem({
  message,
  me,
}: {
  message: FamilyMessage;
  me: FamilyRoomView["me"];
}) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const mine = message.author.id === me.id;
  const inChat = message.kind === "chat";

  const remove = () => {
    if (!window.confirm("Remove this for everyone?")) return;
    act("DELETE", `messages?kind=${message.kind}&id=${message.id}`).catch(
      (error: Error) => setProblem(error.message),
    );
  };

  return (
    <li
      className={cn(
        "rounded-2xl border px-4 py-3",
        inChat ? "w-fit max-w-[85%]" : "w-full",
        mine
          ? "border-purple-200 bg-purple-100"
          : "border-border bg-card text-card-foreground",
        inChat && mine && "self-end",
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 text-base text-stone-700">
        <span className="font-semibold text-primary">
          {mine ? "You" : message.author.name}
        </span>
        <time dateTime={message.dateCreated}>{messageTime(message)}</time>
      </div>
      <p className="whitespace-pre-wrap text-lg leading-normal [overflow-wrap:anywhere]">
        {message.text}
      </p>
      {(mine || me.isGuardian) && (
        <button
          type="button"
          onClick={remove}
          aria-label={`Remove: ${message.text.slice(0, 40)}`}
          className="-mb-2 -ml-2 min-h-12 rounded-lg px-2 text-base text-stone-700 underline outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Remove
        </button>
      )}
      <div role="alert" className="text-base text-error-text">
        {problem}
      </div>
    </li>
  );
}
