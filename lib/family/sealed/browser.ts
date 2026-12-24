import { isTvApp } from "@/lib/signage/tv-app";
import type { FamilyRoomView } from "../messages";
import { SealedChat, type SealServer } from "./chat";
import { looksSealed, type DeviceKind, type DeviceNews } from "./protocol";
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

const server: SealServer = {
  look: (device, since) => call<DeviceNews>(`?device=${device}&since=${since}`),
  ask: (device, kind, keyPackage) => call("", { device, kind, keyPackage }),
  start: async (device, kind, group, instead) =>
    (await call<{ group: string }>("/group", { device, kind, group, instead }))
      .group,
  change: async (change) =>
    (await call<{ taken: boolean }>("/changes", change)).taken,
};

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
export async function openRoom(view: FamilyRoomView): Promise<FamilyRoomView> {
  try {
    if (view.sealedFor) {
      const chat = await sealedChat();
      const { view: opened, status } = await chat.sync(view, view.sealedFor);
      return { ...opened, seal: status };
    }
  } catch (error) {
    // The board works without it, and the next look tries again.
    console.error("The locked chat can't be opened", error);
  }
  return {
    ...view,
    chat: view.chat.map((message) =>
      looksSealed(message.text)
        ? {
            ...message,
            text: "A locked message. It can't be opened right now.",
            seal: "locked" as const,
          }
        : message,
    ),
  };
}
