import { useEffect } from "react";
import type { FamilyRoomView } from "./messages";

/**
 * Tells the family how far this person has read, once the newest message is
 * really in front of them.
 */
export function useMarkSeen(room: FamilyRoomView, inView: () => boolean) {
  const newest = room.chat.at(-1);
  const last = room.seen?.find(({ by }) => by === room.me.id)?.messageId;
  const messageId =
    room.me.joined && newest?.author.id !== room.me.id && newest?.id !== last
      ? newest?.id
      : undefined;

  useEffect(() => {
    if (!messageId) return;
    let told = false;
    const tell = () => {
      if (told || document.visibilityState !== "visible" || !inView()) return;
      told = true;
      // Nothing depends on it, so nobody is bothered when it fails.
      fetch("/api/family/seen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      }).catch(() => {});
    };
    tell();
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [messageId, inView]);
}
