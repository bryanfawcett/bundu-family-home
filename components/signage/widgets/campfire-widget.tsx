"use client";

import { Flame } from "lucide-react";
import { useFamilyRoom } from "@/lib/family/use-family-room";
import type { FamilyMessage, FamilyRoomView } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

/** More than fit; the oldest slide out of sight at the top. */
const MESSAGES_SHOWN = 12;
/** More faces than this would touch each other. */
const SEATS = 10;

const time = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** The family sitting in a circle around the fire. */
function Circle({ people }: { people: FamilyRoomView["circle"] }) {
  const seated = people.slice(0, SEATS);
  return (
    <div className="relative h-40 w-64 shrink-0">
      <Flame
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 fill-current text-display-accent"
      />
      <ul aria-label="Around the fire">
        {seated.map(({ id, name }, seat) => {
          const angle = (2 * Math.PI * seat) / seated.length - Math.PI / 2;
          return (
            <li
              key={id}
              className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-stone-50 text-lg font-semibold text-stone-950"
              style={{
                left: `${50 + 42 * Math.cos(angle)}%`,
                top: `${50 + 37 * Math.sin(angle)}%`,
              }}
            >
              <span aria-hidden="true">{[...name][0]?.toUpperCase()}</span>
              <span className="sr-only">{name}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Message({ message }: { message: FamilyMessage }) {
  return (
    <li className="text-xl leading-snug [overflow-wrap:anywhere]">
      <span className="font-semibold text-white">{message.author.name}</span>{" "}
      <span className="text-base text-display-muted">
        {message.kind === "notice" && "on the board, "}
        <time dateTime={message.dateCreated}>
          {time.format(new Date(message.dateCreated))}
        </time>
      </span>
      <p className="line-clamp-3 text-white/90">{message.text}</p>
    </li>
  );
}

/**
 * The family's campfire on the display: who is around it, and what the chat
 * and the board last said. `wide` lays it out as a strip.
 */
export function CampfireWidget({ wide = false }: { wide?: boolean }) {
  const { data: room } = useFamilyRoom();
  if (!room) return null;
  const messages = [...room.chat, ...room.notices]
    .sort((a, b) => a.dateCreated.localeCompare(b.dateCreated))
    .slice(-MESSAGES_SHOWN);

  return (
    <section
      aria-label="Family campfire"
      className={cn(
        "flex items-center gap-6 overflow-hidden rounded-xl bg-display-panel p-6 backdrop-blur-md drop-shadow-lg",
        wide ? "h-52 max-sm:h-80 max-sm:flex-col" : "h-full flex-col",
      )}
    >
      <Circle people={room.circle} />
      {messages.length > 0 ? (
        // The newest message is always whole; older ones get cut off first.
        <ul className="flex min-h-0 w-full min-w-0 flex-1 flex-col justify-end gap-3 self-stretch overflow-hidden">
          {messages.map((message) => (
            <Message key={message.id} message={message} />
          ))}
        </ul>
      ) : (
        <p className="text-xl leading-snug text-display-muted">
          {room.me.joined
            ? "No one has said anything yet. Open Family messages on a phone or tablet to start."
            : "Open Family messages on a phone or tablet to join your family here."}
        </p>
      )}
    </section>
  );
}
