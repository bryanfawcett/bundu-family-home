"use client";

import { useState } from "react";
import { format, isToday } from "date-fns";
import { Key, Trash } from "@/components/ui/icons";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyMessage, FamilyRoomView } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

export function messageTime(message: FamilyMessage) {
  const date = new Date(message.dateCreated);
  return format(date, isToday(date) ? "HH:mm" : "EEE d MMM, HH:mm");
}

/**
 * One chat message or notice. Links in it are only text, never clickable.
 * Pressing it shows Remove, to those who may.
 */
export function MessageItem({
  message,
  me,
  first = true,
  last = true,
}: {
  message: FamilyMessage;
  me: FamilyRoomView["me"];
  /** Of what one person said in one go. */
  first?: boolean;
  last?: boolean;
}) {
  const act = useFamilyAction();
  const [chosen, setChosen] = useState(false);
  const [problem, setProblem] = useState("");
  const mine = message.author.id === me.id;
  const inChat = message.kind === "chat";
  const canRemove = mine || me.isGuardian;

  const remove = () => {
    if (!window.confirm("Remove this for everyone?")) return;
    act("DELETE", `messages?kind=${message.kind}&id=${message.id}`).catch(
      (error: Error) => setProblem(error.message),
    );
  };

  const choose = () => {
    // Someone copying a few words isn't choosing the message.
    if (canRemove && !window.getSelection()?.toString()) setChosen(!chosen);
  };

  const time = (
    <time
      dateTime={message.dateCreated}
      className={cn(
        "text-sm",
        inChat && "float-right ml-3 mt-1",
        inChat && mine ? "text-primary-foreground" : "text-muted-foreground",
      )}
    >
      {inChat
        ? format(new Date(message.dateCreated), "HH:mm")
        : messageTime(message)}
    </time>
  );

  return (
    <li
      className={cn(
        "flex flex-col",
        inChat ? "max-w-[85%]" : "w-full",
        inChat && mine ? "items-end self-end" : "items-start",
        first ? "mt-3.5" : "mt-[7px]",
      )}
    >
      {/* A keyboard and a screen reader reach Remove without this. */}
      <div
        onClick={choose}
        className={cn(
          "rounded-[20px] px-3.5 py-[7px]",
          canRemove && "cursor-pointer",
          inChat && mine
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground",
          inChat && last && (mine ? "rounded-br-md" : "rounded-bl-md"),
          !inChat && "w-full py-2.5",
        )}
      >
        {inChat ? (
          first && (
            <span
              className={
                mine ? "sr-only" : "block text-base font-semibold text-primary"
              }
            >
              {mine ? "You" : message.author.name}
            </span>
          )
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="text-base font-semibold text-primary">
              {mine ? "You" : message.author.name}
            </span>
            {time}
          </div>
        )}
        <p className="whitespace-pre-wrap leading-normal [overflow-wrap:anywhere]">
          {message.seal === "locked" && (
            <Key className="mr-1.5 inline size-4" aria-hidden="true" />
          )}
          {message.text}
          {message.seal === "plain" && (
            <span className="ml-2 text-sm">(not locked)</span>
          )}
          {inChat && time}
        </p>
      </div>
      {canRemove && (
        <button
          type="button"
          onClick={remove}
          aria-label={`Remove: ${message.text.slice(0, 40)}`}
          className={cn(
            "mt-[7px] inline-flex min-h-[45px] items-center gap-2 rounded-full border border-control-border bg-background px-[17px] text-base font-medium text-destructive outline-none focus-visible:ring-2 focus-visible:ring-ring",
            !chosen && "sr-only focus-visible:not-sr-only",
          )}
        >
          <Trash className="size-5" aria-hidden="true" />
          Remove
        </button>
      )}
      <div role="alert" className="text-base text-destructive">
        {problem}
      </div>
    </li>
  );
}
