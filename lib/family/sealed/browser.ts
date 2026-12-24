import { isTvApp } from "@/lib/signage/tv-app";
import type { FamilyRoomView } from "../messages";
import { SealedChat } from "./chat";
import { openRoomWith, sealServer } from "./kit";
import type { DeviceKind } from "./protocol";
import { browserStore } from "./store";
import init, * as seal from "./wasm/family_seal";

/** Loaded only in a family whose chat is sealed: it is over half a megabyte. */

async function call<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`/api/family/devices${path}`, {
    cache: "no-store",
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(answer.error ?? "Can't reach the family right now");
  }
  return answer.data;
}

const server = sealServer(call);

function deviceKind(): DeviceKind {
  if (isTvApp()) return "tv";
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone|Android.*Mobile/.test(userAgent)) return "phone";
  // An iPad says that it is a Mac.
  const isIPad = /Macintosh/.test(userAgent) && maxTouchPoints > 1;
  return isIPad || /iPad|Android/.test(userAgent) ? "tablet" : "computer";
}

const LOCK = "family-seal";

let chat: Promise<SealedChat> | undefined;

export function sealedChat(): Promise<SealedChat> {
  chat ??= init().then(
    () =>
      new SealedChat({
        seal,
        store: browserStore,
        server,
        kind: deviceKind(),
        newId: () => crypto.randomUUID(),
        digest: async (text) => {
          const bytes = new TextEncoder().encode(text);
          const hash = await crypto.subtle.digest("SHA-256", bytes);
          return Array.from(new Uint8Array(hash), (byte) =>
            byte.toString(16).padStart(2, "0"),
          ).join("");
        },
        alone: (run) => navigator.locks.request(LOCK, run),
      }),
  );
  // A download that failed is tried again next time.
  chat.catch(() => (chat = undefined));
  return chat;
}

/** The family's messages with the chat opened, as far as this device can. */
export const openRoom = (view: FamilyRoomView) =>
  openRoomWith(view, sealedChat);
