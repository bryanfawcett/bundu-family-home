import { useCallback, useEffect } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { forgetLocalCopy, readLocalCopy, saveLocalCopy } from "./local-copy";
import { CHAT_PAGE, LIVE_PATH, type FamilyRoomView } from "./messages";

const CANNOT_LOAD = "Can't load your family's messages. Trying again soon.";
const ROOM = ["family-room"];
/** Catches anything a live connection missed without noticing. */
const BACKSTOP_MS = 60_000;
const MAX_RECONNECT_MS = 60_000;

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
  const { data }: { data: FamilyRoomView } = await response.json();
  if (chatLimit === CHAT_PAGE) void saveLocalCopy(data);
  return data;
}

/** The family's messages, kept up to date for as long as it is on screen. */
export function useFamilyRoom(chatLimit = CHAT_PAGE) {
  const queryClient = useQueryClient();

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
    const refresh = () => queryClient.invalidateQueries({ queryKey: ROOM });

    function connect() {
      if (stopped || (socket && socket.readyState <= WebSocket.OPEN)) return;
      socket = new WebSocket(
        `${window.location.origin.replace(/^http/, "ws")}${LIVE_PATH}`,
      );
      socket.onopen = () => {
        delay = 1000;
        void refresh();
      };
      socket.onmessage = () => void refresh();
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
      document.removeEventListener("visibilitychange", onVisible);
      socket?.close();
    };
  }, [queryClient]);

  return useQuery({
    queryKey: [...ROOM, chatLimit],
    queryFn: () => loadRoom(chatLimit),
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: BACKSTOP_MS,
  });
}

/** Changes something in the room. Rejects with words to show the person. */
export function useFamilyAction() {
  const queryClient = useQueryClient();
  return useCallback(
    async (method: "POST" | "PUT" | "DELETE", path: string, body?: object) => {
      const offline = "That didn't go through. Check your connection.";
      const response = await fetch(`/api/family/${path}`, {
        method,
        ...(body && {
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
