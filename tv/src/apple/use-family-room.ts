import { useEffect, useState } from "react";
import { HOME_ORIGIN } from "../home";
import { LOCKED_SAMPLE } from "../seal/sample";
import { fetchFamilyRoom } from "./api";
import type { FamilyRoom } from "./family";
import { SAMPLE } from "./sample";

const LIVE_URL = `${HOME_ORIGIN.replace(/^http/, "ws")}/api/family/live`;
/** Catches anything a live connection missed without noticing. */
const BACKSTOP_MS = LOCKED_SAMPLE ? 3_000 : 60_000;
const MAX_RECONNECT_MS = 60_000;

/**
 * The family's messages, as they arrive. The live connection only says that
 * something changed, and the TV then asks for it with its own sign-in.
 */
export function useFamilyRoom(
  on: boolean,
  onError: (error: unknown) => void,
): FamilyRoom | null {
  const [room, setRoom] = useState<FamilyRoom | null>(null);

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 1000;
    let asked = 0;

    const look = async () => {
      asked += 1;
      const turn = asked;
      try {
        const next = await fetchFamilyRoom();
        // An answer that a later one has overtaken is out of date.
        if (!stopped && turn === asked) setRoom(next);
      } catch (error) {
        if (!stopped) onError(error);
      }
    };
    const connect = () => {
      if (stopped || SAMPLE) return;
      // The site only answers its own pages, which a browser vouches for.
      // @ts-expect-error React Native's types leave out these options.
      socket = new WebSocket(LIVE_URL, null, {
        headers: { origin: HOME_ORIGIN },
      }) as WebSocket;
      socket.onopen = () => {
        delay = 1000;
        void look();
      };
      socket.onmessage = () => void look();
      socket.onclose = () => {
        if (stopped) return;
        // Looking first also renews an expired sign-in, which the live
        // connection can't do for itself.
        timer = setTimeout(() => void look().then(connect), delay);
        delay = Math.min(delay * 2, MAX_RECONNECT_MS);
      };
    };

    void look().then(connect);
    const backstop = setInterval(look, BACKSTOP_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(backstop);
      socket?.close();
    };
  }, [on, onError]);

  return on ? room : null;
}
