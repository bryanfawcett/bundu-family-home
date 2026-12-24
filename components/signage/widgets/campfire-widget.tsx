"use client";

import { Flame } from "lucide-react";
import { useFamilyRoom } from "@/lib/family/use-family-room";
import type { FamilyMessage, FamilyRoomView } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

/** More than fit. */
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
    <div className="relative h-32 w-60 shrink-0 [@container(max-height:16rem)_or_(max-width:18rem)]:hidden">
      <Flame
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 fill-current text-display-accent"
      />
      <ul aria-label="Around the fire">
        {seated.map(({ id, name }, seat) => {
          const angle = (2 * Math.PI * seat) / seated.length - Math.PI / 2;
          return (
            <li
              key={id}
              className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-stone-50 text-base font-semibold text-stone-950"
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
    <li className="w-full text-xl leading-snug [overflow-wrap:anywhere]">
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
    .sort((a, b) => b.dateCreated.localeCompare(a.dateCreated))
    .slice(0, MESSAGES_SHOWN);

  return (
    // Where there is little room, the messages matter more than the
    // circle, and a strip too thin to read shows nothing.
    <div
      className={cn(
        "h-full",
        wide
          ? "max-md:portrait:[container-type:size]"
          : "[container-type:size]",
      )}
    >
      <section
        aria-label="Family campfire"
        className={cn(
          "flex items-center gap-6 overflow-hidden [@container(max-height:5rem)]:hidden rounded-xl bg-display-panel backdrop-blur-md drop-shadow-lg",
          wide
            ? "h-36 px-6 py-2 max-md:portrait:h-full max-md:portrait:flex-col max-md:portrait:py-4"
            : "h-full flex-col p-6",
        )}
      >
        <Circle people={room.circle} />
        {messages.length > 0 ? (
          // From the bottom up. A message that doesn't fit whole wraps into a
          // second column, out of sight.
          <ul className="flex min-h-0 w-full min-w-0 flex-1 flex-col-reverse flex-wrap gap-3 self-stretch overflow-hidden">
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
    </div>
  );
}
