"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Flag, Maximize, Reply, Trash } from "@/components/ui/icons";
import { useFamilyAction } from "@/lib/family/use-family-room";
import { reactionsByKey } from "@/lib/family/reactions";
import {
  REACTIONS,
  type FamilyMessage,
  type FamilyRoomView,
} from "@/lib/family/messages";
import { cn } from "@/lib/utils";
import { BlockDialog } from "./block-dialog";
import { PhotoDialog } from "./photo-dialog";
import { ReportDialog } from "./report-dialog";

const names = new Intl.ListFormat("en", { type: "conjunction" });

const ACTION =
  "inline-flex min-h-[45px] items-center gap-2 rounded-full px-3.5 text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** What this person may do with a message, shown under the one they pressed. */
export function MessageActions({
  message,
  room,
  onReply,
  onDone,
}: {
  message: FamilyMessage;
  room: FamilyRoomView;
  /** Only in the chat, and only for someone who may write. */
  onReply?: () => void;
  onDone: () => void;
}) {
  const act = useFamilyAction();
  const boxRef = useRef<HTMLDivElement>(null);
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const [problem, setProblem] = useState("");
  const { me, circle } = room;
  const mine = message.author.id === me.id;
  const myReaction = message.reactions?.find(({ by }) => by === me.id)?.key;
  const given = reactionsByKey(message, circle);

  // It opens under the message, which may be at the edge of the screen.
  // In braces: new browsers return a promise here, which React would take for
  // the effect's cleanup and call.
  useEffect(() => {
    boxRef.current?.scrollIntoView?.({ block: "nearest" });
  }, []);

  const attempt = (done: Promise<void>) => {
    setProblem("");
    done.then(onDone).catch((error: Error) => setProblem(error.message));
  };

  const react = (key: string) =>
    attempt(
      key === myReaction
        ? act("DELETE", `reactions?messageId=${message.id}`)
        : act("PUT", "reactions", { messageId: message.id, key }),
    );

  const remove = () => {
    if (!window.confirm("Remove this for everyone?")) return;
    attempt(act("DELETE", `messages?kind=${message.kind}&id=${message.id}`));
  };

  return (
    <div
      ref={boxRef}
      className="mt-[7px] max-w-full rounded-3xl border border-border bg-card p-1 shadow-md"
    >
      {onReply && (
        <div role="group" aria-label="React" className="flex">
          {Object.entries(REACTIONS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={key === myReaction}
              onClick={() => react(key)}
              className={cn(
                "size-[45px] rounded-full text-2xl leading-none outline-none focus-visible:ring-2 focus-visible:ring-ring",
                key === myReaction && "bg-primary",
              )}
            >
              {key}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap">
        {onReply && (
          <button type="button" onClick={onReply} className={ACTION}>
            <Reply className="size-5" aria-hidden="true" />
            Reply
          </button>
        )}
        {message.photo && (
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            className={ACTION}
          >
            <Maximize className="size-5" aria-hidden="true" />
            Larger
          </button>
        )}
        {(mine || me.isGuardian) && (
          <button
            type="button"
            onClick={remove}
            className={cn(ACTION, "text-destructive")}
          >
            <Trash className="size-5" aria-hidden="true" />
            Remove
          </button>
        )}
        {!mine && !me.isGuardian && (
          <button
            type="button"
            onClick={() => setReporting(true)}
            className={ACTION}
          >
            <Flag className="size-5" aria-hidden="true" />
            Report
          </button>
        )}
        {!mine && me.joined && (
          <button
            type="button"
            onClick={() => setBlocking(true)}
            className={ACTION}
          >
            <Ban className="size-5" aria-hidden="true" />
            Block
          </button>
        )}
      </div>
      {given.length > 0 && (
        <ul aria-label="Who reacted" className="px-3.5 pb-2 text-base">
          {given.map(({ key, names: from }) => (
            <li key={key}>
              {key} {names.format(from)}
            </li>
          ))}
        </ul>
      )}
      <div role="alert" className="px-3.5 text-base text-destructive">
        {problem}
      </div>
      {enlarged && (
        <PhotoDialog message={message} onClose={() => setEnlarged(false)} />
      )}
      {blocking && (
        <BlockDialog
          person={message.author}
          onClose={() => setBlocking(false)}
        />
      )}
      {reporting && (
        <ReportDialog message={message} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
