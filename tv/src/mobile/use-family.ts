import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  CHAT_PAGE,
  LIVE_PATH,
  MAX_CHAT,
  TYPING,
  TYPING_EVERY_MS,
  type FamilyRoomView,
  type LiveNews,
  type MessageKind,
} from "../../../lib/family/messages";
import { SignedOutError } from "../apple/api";
import { SAMPLE } from "../apple/sample";
import { PausedContext } from "../apple/use-refreshed";
import type { SealedChat } from "../../../lib/family/sealed/chat";
import { openLiveSocket } from "../live-socket";
import { isSealed, sealedChat, sealText } from "../seal";
import { LOCKED_SAMPLE } from "../seal/sample";
import { changeRoom, fetchRoom } from "./api";
import { readMessages, saveMessages } from "./storage";

/** Catches anything a live connection missed without noticing. */
const BACKSTOP_MS = LOCKED_SAMPLE ? 3_000 : 60_000;
const MAX_RECONNECT_MS = 60_000;
/** Someone who stops writing says nothing, so this waits a little longer. */
const TYPING_SHOWN_MS = TYPING_EVERY_MS + 2000;

export type Change = (
  ...change: Parameters<typeof changeRoom>
) => Promise<void>;

export interface Family {
  room: FamilyRoomView | null;
  /** Why the family can't be reached. What shows may be old. */
  problem: string | null;
  /** Rejects with words to show the person. */
  change: Change;
  /** The ids of who is writing now. */
  typing: string[];
  /** Tells the others that this person is writing. */
  sayTyping: () => void;
  /** Tells the others how far this person has read. */
  markSeen: (messageId: string) => void;
  /** Does something with this device's side of a locked chat. */
  act: (does: (chat: SealedChat) => Promise<void>) => Promise<void>;
  /** Missing when there is nothing earlier. */
  showEarlier?: () => void;
}

/**
 * The family's messages, kept up to date while the app is open. The live
 * connection only says that something changed.
 */
export function useFamily(onSignedOut: () => void): Family {
  const [room, setRoom] = useState<FamilyRoomView | null>(readMessages);
  const [problem, setProblem] = useState<string | null>(null);
  const [limit, setLimit] = useState(CHAT_PAGE);
  const latestLimit = useRef(limit);
  const asked = useRef(0);
  const live = useRef<WebSocket>(undefined);
  const lastTyped = useRef(0);
  const [typing, setTyping] = useState<string[]>([]);

  const look = useCallback(async () => {
    asked.current += 1;
    const turn = asked.current;
    const chat = latestLimit.current;
    try {
      const next = await fetchRoom(chat);
      // An answer that a later one has overtaken is out of date.
      if (turn !== asked.current) return;
      setRoom(next);
      setProblem(null);
      if (chat === CHAT_PAGE && !SAMPLE) saveMessages(next);
    } catch (error) {
      if (turn !== asked.current) return;
      if (error instanceof SignedOutError) onSignedOut();
      else setProblem((error as Error).message);
    }
  }, [onSignedOut]);

  const paused = useContext(PausedContext);
  useEffect(() => {
    if (paused) return;
    let stopped = false;
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 1000;
    const typists = new Map<string, ReturnType<typeof setTimeout>>();

    const stopTyping = (id: string) => {
      clearTimeout(typists.get(id));
      typists.delete(id);
      setTyping([...typists.keys()]);
    };
    const hear = (news: LiveNews) => {
      if ("typing" in news) {
        const { typing: id } = news;
        clearTimeout(typists.get(id));
        typists.set(
          id,
          setTimeout(() => stopTyping(id), TYPING_SHOWN_MS),
        );
        setTyping([...typists.keys()]);
      } else {
        const others = ({ by }: { by: string }) => by !== news.seen.by;
        setRoom(
          (now) =>
            now && {
              ...now,
              seen: [...(now.seen ?? []).filter(others), news.seen],
            },
        );
      }
    };

    const connect = () => {
      if (stopped || SAMPLE || AppState.currentState === "background") return;
      if (socket && socket.readyState <= WebSocket.OPEN) return;
      const next = openLiveSocket(`${LIVE_PATH}?with=${TYPING}`);
      socket = next;
      live.current = next;
      next.addEventListener("open", () => {
        delay = 1000;
        void look();
      });
      next.addEventListener("message", ({ data }) => {
        if (data !== "changed") return hear(JSON.parse(data));
        // Most often it is what they were writing.
        for (const id of typists.keys()) stopTyping(id);
        void look();
      });
      next.addEventListener("close", () => {
        if (stopped || socket !== next) return;
        clearTimeout(timer);
        // Looking first also renews an expired sign-in, which the live
        // connection can't do for itself.
        timer = setTimeout(() => void look().then(connect), delay);
        delay = Math.min(delay * 2, MAX_RECONNECT_MS);
      });
    };

    // A phone that was asleep has missed everything since.
    const waking = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      delay = 1000;
      void look().then(connect);
    });
    const backstop = setInterval(() => {
      if (AppState.currentState === "active") void look();
    }, BACKSTOP_MS);

    void look().then(connect);
    return () => {
      stopped = true;
      asked.current += 1;
      clearTimeout(timer);
      clearInterval(backstop);
      for (const id of typists.keys()) stopTyping(id);
      waking.remove();
      socket?.close();
    };
  }, [look, paused]);

  const change = useCallback<Change>(
    async (method, path, body) => {
      const said = body as { kind?: MessageKind; text?: string } | undefined;
      try {
        if (room && isSealed(room) && said?.kind === "chat" && said.text) {
          const text = await sealText(said.text.trim(), room);
          await changeRoom(method, path, { ...said, text });
        } else {
          await changeRoom(method, path, body);
        }
      } catch (error) {
        if (error instanceof SignedOutError) onSignedOut();
        throw error;
      }
      await look();
    },
    [look, onSignedOut, room],
  );

  const act = useCallback<Family["act"]>(
    async (does) => {
      await does(await sealedChat());
      await look();
    },
    [look],
  );

  const sayTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTyped.current < TYPING_EVERY_MS) return;
    if (live.current?.readyState !== WebSocket.OPEN) return;
    lastTyped.current = now;
    live.current.send(TYPING);
  }, []);

  const markSeen = useCallback((messageId: string) => {
    // Nothing depends on it, so nobody is bothered when it fails.
    void Promise.resolve(changeRoom("POST", "seen", { messageId })).catch(
      () => {},
    );
  }, []);

  const showEarlier = () => {
    latestLimit.current = limit + CHAT_PAGE;
    setLimit(latestLimit.current);
    void look();
  };

  return {
    room,
    problem,
    change,
    typing,
    sayTyping,
    markSeen,
    act,
    showEarlier:
      room?.hasEarlierChat && limit < MAX_CHAT ? showEarlier : undefined,
  };
}

/** Runs a change, and keeps what to say when it fails. */
export function useChange(change: Change) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (...args: Parameters<Change>) => {
    setBusy(true);
    setProblem("");
    try {
      await change(...args);
      return true;
    } catch (error) {
      setProblem((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}
