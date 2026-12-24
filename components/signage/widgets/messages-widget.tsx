"use client";

import { useFamilyRoom } from "@/lib/family/use-family-room";
import type { FamilyMessage } from "@/lib/family/messages";

const CHAT_SHOWN = 2;

function Line({ message }: { message: FamilyMessage }) {
  return (
    <p className="line-clamp-2 text-xl leading-snug [overflow-wrap:anywhere]">
      <span className="font-semibold text-white">{message.author.name}</span>{" "}
      {message.text}
    </p>
  );
}

/** The newest notice and the last things said, for anyone walking past. */
export function MessagesWidget() {
  const { data: room } = useFamilyRoom();
  const notice = room?.notices[0];
  const chat = room?.chat.slice(-CHAT_SHOWN) ?? [];
  if (!notice && chat.length === 0) return null;

  return (
    <section
      aria-label="Family messages"
      className="space-y-3 rounded-xl bg-black/50 p-6 text-white/80 backdrop-blur-md drop-shadow-lg"
    >
      {notice && (
        <>
          <h2 className="text-lg font-semibold">Board</h2>
          <Line message={notice} />
        </>
      )}
      {chat.length > 0 && (
        <>
          <h2 className="text-lg font-semibold">Chat</h2>
          {chat.map((message) => (
            <Line key={message.id} message={message} />
          ))}
        </>
      )}
    </section>
  );
}
