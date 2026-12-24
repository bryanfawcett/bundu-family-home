import { useCallback, useEffect, useRef, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { forgetLocalCopy, readLocalCopy, saveLocalCopy } from "./local-copy";
import type { SealedChat } from "./sealed/chat";
import {
  CHAT_PAGE,
  LIVE_PATH,
  TYPING,
  TYPING_EVERY_MS,
  type FamilyMessage,
  type FamilyRoomView,
  type LiveNews,
} from "./messages";
import { coverRudeWords } from "./word-filter";

const CANNOT_LOAD = "Can't load your family's messages. Trying again soon.";
const ROOM = ["family-room"];
/** Catches anything a live connection missed without noticing. */
const BACKSTOP_MS = 60_000;
const MAX_RECONNECT_MS = 60_000;
/** Someone who stops writing says nothing, so this waits a little longer. */
const TYPING_SHOWN_MS = TYPING_EVERY_MS + 2000;

async function loadRoom(chatLimit: number): Promise<FamilyRoomView> {
  const response = await fetch(`/api/family/messages?chat=${chatLimit}`, {
    cache: "no-store",
  });
  if (response.status === 401) {
    // Signed out, or no longer in this family: keep nothing of it here.
    await forgetLocalCopy();
    window.location.replace(
      `/sign-in?from=${encodeURIComponent(window.location.pathname)}`,
    );
  }
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    // These two come with words for the person; anything else is a fault.
    const explained = response.status === 403 || response.status === 503;
    throw new Error((explained && error) || CANNOT_LOAD);
  }
  const { data: view }: { data: FamilyRoomView } = await response.json();
  // Null or missing in a family whose chat isn't sealed.
  const data =
    typeof view.sealedFor === "string"
      ? await (await import("./sealed/browser")).openRoom(view)
      : view;
  // An app that doesn't have the filter yet can still send a rude word.
  const cover = (message: FamilyMessage) => ({
    ...message,
    text: coverRudeWords(message.text),
  });
  const room = {
    ...data,
    chat: data.chat.map(cover),
    notices: data.notices.map(cover),
  };
  if (chatLimit === CHAT_PAGE) void saveLocalCopy(room);
  return room;
}

/**
 * The family's messages, kept up to date for as long as it is on screen. A
 * screen to write on also hears who is writing and who has seen what.
 */
export function useFamilyRoom(chatLimit = CHAT_PAGE, { canChat = false } = {}) {
  const queryClient = useQueryClient();
  const live = useRef<WebSocket>(undefined);
  const lastTyped = useRef(0);
  const [typing, setTyping] = useState<string[]>([]);

  /** Tells the others that this person is writing, now and then. */
  const sayTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTyped.current < TYPING_EVERY_MS) return;
    if (live.current?.readyState !== WebSocket.OPEN) return;
    lastTyped.current = now;
    live.current.send(TYPING);
  }, []);

  useEffect(() => {
    void readLocalCopy().then((copy) => {
      if (copy) {
        queryClient.setQueryData<FamilyRoomView>(
          [...ROOM, CHAT_PAGE],
          (current) => current ?? copy,
          { updatedAt: 1 },
        );
      }
    });
  }, [queryClient]);

  useEffect(() => {
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 1000;
    let stopped = false;
    const typists = new Map<string, ReturnType<typeof setTimeout>>();
    const refresh = () => queryClient.invalidateQueries({ queryKey: ROOM });

    const stopTyping = (id: string) => {
      clearTimeout(typists.get(id));
      typists.delete(id);
      setTyping([...typists.keys()]);
    };

    function hear(news: LiveNews) {
      if ("typing" in news) {
        const { typing: id } = news;
        clearTimeout(typists.get(id));
        typists.set(
          id,
          setTimeout(() => stopTyping(id), TYPING_SHOWN_MS),
        );
        setTyping([...typists.keys()]);
      } else {
        queryClient.setQueriesData<FamilyRoomView>(
          { queryKey: ROOM },
          (room) =>
            room && {
              ...room,
              seen: [
                ...(room.seen ?? []).filter(({ by }) => by !== news.seen.by),
                news.seen,
              ],
            },
        );
      }
    }

    function connect() {
      if (stopped || (socket && socket.readyState <= WebSocket.OPEN)) return;
      socket = new WebSocket(
        `${window.location.origin.replace(/^http/, "ws")}${LIVE_PATH}${canChat ? `?with=${TYPING}` : ""}`,
      );
      live.current = socket;
      socket.onopen = () => {
        delay = 1000;
        void refresh();
      };
      socket.onmessage = ({ data }: MessageEvent<string>) => {
        if (data !== "changed") return hear(JSON.parse(data));
        // Most often it is what they were writing.
        for (const id of typists.keys()) stopTyping(id);
        void refresh();
      };
      socket.onclose = () => {
        if (stopped) return;
        clearTimeout(timer);
        // Loading first also renews an expired sign-in, which the live
        // connection can't do for itself.
        timer = setTimeout(() => void refresh().then(connect), delay);
        delay = Math.min(delay * 2, MAX_RECONNECT_MS);
      };
    }

    // A phone that was asleep has missed everything since.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      delay = 1000;
      void refresh().then(connect);
    };

    connect();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      typists.forEach((waiting) => clearTimeout(waiting));
      document.removeEventListener("visibilitychange", onVisible);
      socket?.close();
    };
  }, [queryClient, canChat]);

  const query = useQuery({
    queryKey: [...ROOM, chatLimit],
    queryFn: () => loadRoom(chatLimit),
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: BACKSTOP_MS,
  });
  return { ...query, typing, sayTyping };
}

/** Does something with this device's side of a sealed chat. */
export function useSealedChat() {
  const queryClient = useQueryClient();
  return useCallback(
    async (act: (chat: SealedChat) => Promise<void>) => {
      const { sealedChat } = await import("./sealed/browser");
      await act(await sealedChat());
      await queryClient.invalidateQueries({ queryKey: ROOM });
    },
    [queryClient],
  );
}

/** What to send for a text, which only the family's devices can read. */
export async function sealText(text: string, room: FamilyRoomView) {
  const { sealedChat } = await import("./sealed/browser");
  const chat = await sealedChat();
  return chat.write(text, room.sealedFor ?? "", room.me.isGuardian);
}

/** Changes something in the room. Rejects with words to show the person. */
export function useFamilyAction() {
  const queryClient = useQueryClient();
  return useCallback(
    async (
      method: "POST" | "PUT" | "DELETE",
      path: string,
      body?: object | FormData,
    ) => {
      const offline = "That didn't go through. Check your connection.";
      const response = await fetch(`/api/family/${path}`, {
        method,
        ...(body instanceof FormData
          ? { body }
          : body && {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }),
      }).catch(() => {
        throw new Error(offline);
      });
      if (!response.ok) {
        const { error } = await response.json().catch(() => ({}));
        throw new Error(response.status < 500 && error ? error : offline);
      }
      await queryClient.invalidateQueries({ queryKey: ROOM });
    },
    [queryClient],
  );
}
