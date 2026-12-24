"use client";

import { format, isToday } from "date-fns";
import { Key } from "@/components/ui/icons";
import {
  wordsOf,
  type FamilyMessage,
  type FamilyRoomView,
} from "@/lib/family/messages";
import { cn } from "@/lib/utils";
import { MessageActions } from "./message-actions";
import { MessagePhoto } from "./photo";
import { Reactions } from "./reactions";

export function messageTime(message: FamilyMessage) {
  const date = new Date(message.dateCreated);
  return format(date, isToday(date) ? "HH:mm" : "EEE d MMM, HH:mm");
}

const elementId = (messageId: string) => `message-${messageId}`;

/** The message that this one answers. Pressing it goes there. */
function Quote({ message }: { message: FamilyMessage | undefined }) {
  const box =
    "my-1 block min-h-[45px] w-full rounded-xl border-l-4 border-current bg-background/20 px-2.5 py-1 text-left text-base leading-snug";
  if (!message) return <span className={box}>An earlier message</span>;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        document
          .getElementById(elementId(message.id))
          ?.scrollIntoView({ block: "center" });
      }}
      className={cn(
        box,
        "outline-none focus-visible:ring-2 focus-visible:ring-current",
      )}
    >
      <span className="sr-only">Answers </span>
      <span className="block font-semibold">{message.author.name}</span>
      <span className="line-clamp-2 [overflow-wrap:anywhere]">
        {message.text}
      </span>
    </button>
  );
}

/**
 * One chat message or notice. Links in it are only text, never clickable.
 * Pressing it shows what this person may do with it.
 */
export function MessageItem({
  message,
  room,
  first = true,
  last = true,
  chosen,
  onChoose,
  onReply,
}: {
  message: FamilyMessage;
  room: FamilyRoomView;
  /** Of what one person said in one go. */
  first?: boolean;
  last?: boolean;
  /** Whether its actions show. */
  chosen: boolean;
  onChoose: (chosen: boolean) => void;
  onReply?: () => void;
}) {
  const mine = message.author.id === room.me.id;
  const inChat = message.kind === "chat";
  const { replyTo } = message;

  const choose = () => {
    // Someone copying a few words isn't choosing the message.
    if (!window.getSelection()?.toString()) onChoose(!chosen);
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
      id={elementId(message.id)}
      className={cn(
        "flex w-full flex-col",
        inChat && mine ? "items-end" : "items-start",
        first ? "mt-3.5" : "mt-[7px]",
      )}
    >
      {/* A keyboard and a screen reader use the button below. */}
      <div
        onClick={choose}
        className={cn(
          "cursor-pointer rounded-[20px] px-3.5 py-[7px]",
          inChat && mine
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground",
          inChat && "max-w-[85%]",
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
        {replyTo && (
          <Quote message={room.chat.find(({ id }) => id === replyTo)} />
        )}
        <MessagePhoto message={message} className="my-1 max-h-80 rounded-xl" />
        <p className="whitespace-pre-wrap leading-normal [overflow-wrap:anywhere]">
          {message.seal === "locked" && (
            <Key className="mr-1.5 inline size-4" aria-hidden="true" />
          )}
          {wordsOf(message)}
          {message.seal === "plain" && (
            <span className="ml-2 text-sm">(not locked)</span>
          )}
          {inChat && time}
        </p>
      </div>
      <Reactions
        message={message}
        circle={room.circle}
        className="-mt-1 px-2 text-base [&>li]:rounded-full [&>li]:border [&>li]:border-border [&>li]:bg-card [&>li]:px-2"
      />
      <button
        type="button"
        aria-expanded={chosen}
        aria-label={`Options: ${message.text.slice(0, 40)}`}
        onClick={() => onChoose(!chosen)}
        className="sr-only mt-[7px] rounded-full border border-control-border bg-background text-base font-medium outline-none focus-visible:not-sr-only focus-visible:min-h-[45px] focus-visible:px-[17px] focus-visible:ring-2 focus-visible:ring-ring"
      >
        Options
      </button>
      {chosen && (
        <MessageActions
          message={message}
          room={room}
          onReply={onReply}
          onDone={() => onChoose(false)}
        />
      )}
    </li>
  );
}
