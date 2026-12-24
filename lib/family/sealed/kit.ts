import type { FamilyRoomView } from "../messages";
import type { SealedChat, SealServer } from "./chat";
import { looksSealed, type DeviceNews } from "./protocol";

/** What the website and the apps do the same way around a sealed chat. */

/** Asks /api/family/devices, plus a path. It posts when there is a body. */
export type CallServer = <T>(path: string, body?: object) => Promise<T>;

export const sealServer = (call: CallServer): SealServer => ({
  look: (device, since) => call<DeviceNews>(`?device=${device}&since=${since}`),
  ask: (device, kind, keyPackage) => call("", { device, kind, keyPackage }),
  start: async (device, kind, group, instead) =>
    (await call<{ group: string }>("/group", { device, kind, group, instead }))
      .group,
  change: async (change) =>
    (await call<{ taken: boolean }>("/changes", change)).taken,
});

/** The family's messages with the chat opened, as far as this device can. */
export async function openRoomWith(
  view: FamilyRoomView,
  load: () => Promise<SealedChat>,
): Promise<FamilyRoomView> {
  try {
    if (view.sealedFor) {
      const chat = await load();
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
