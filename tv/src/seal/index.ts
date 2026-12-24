import { Dimensions, Platform } from "react-native";
import {
  CryptoDigestAlgorithm,
  digestStringAsync,
  randomUUID,
} from "expo-crypto";
import type { FamilyRoomView } from "../../../lib/family/messages";
import { SealedChat, type SealKit } from "../../../lib/family/sealed/chat";
import {
  openRoomWith,
  sealServer,
  type CallServer,
} from "../../../lib/family/sealed/kit";
import type { DeviceKind } from "../../../lib/family/sealed/protocol";
import { HOME_ORIGIN } from "../home";
import { FamilySeal } from "./module";
import { nativeSeal } from "./native";
import { LOCKED_SAMPLE, meetZoe, SAMPLE_PERSON, sampleServer } from "./sample";
import { appStore } from "./store";

/**
 * The family's locked chat on this phone, tablet or Apple TV. What it does is
 * the website's own code (lib/family/sealed/chat.ts). Google TV shows the
 * website, which does this for itself.
 */

const TIMEOUT_MS = 15_000;

/** Reads as the website's own words for a build that can't open anything. */
const NEEDS_UPDATE = "Update the app to write in the locked chat.";

const call: CallServer = async (path, body) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${HOME_ORIGIN}/api/family/devices${path}`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    const answer = await response.json().catch(() => null);
    if (!response.ok || !answer) {
      throw new Error(answer?.error ?? "Can't reach the family right now");
    }
    return answer.data;
  } finally {
    clearTimeout(timer);
  }
};

function deviceKind(): DeviceKind {
  if (Platform.isTV) return "tv";
  const { width, height } = Dimensions.get("screen");
  // Where Android itself starts to call a phone a tablet.
  return Math.min(width, height) >= 600 ? "tablet" : "phone";
}

/** One at a time. The app is the only one with this device's keys. */
let last: Promise<unknown> = Promise.resolve();
function alone<T>(run: () => Promise<T>): Promise<T> {
  const next = last.then(run);
  last = next.catch(() => undefined);
  return next;
}

const store = FamilySeal && appStore(FamilySeal.folder);

async function open(): Promise<SealedChat> {
  if (!FamilySeal || !store) throw new Error(NEEDS_UPDATE);
  const kit: SealKit = {
    seal: nativeSeal(FamilySeal.call),
    store,
    server: LOCKED_SAMPLE ? sampleServer(SAMPLE_PERSON) : sealServer(call),
    kind: deviceKind(),
    newId: randomUUID,
    digest: (text) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text),
    alone,
  };
  if (LOCKED_SAMPLE) {
    // The made-up server starts empty, so this device does too.
    await store.forgetAll();
    // On a phone the person here is a parent, and on a TV Zoë is.
    meetZoe(kit, Platform.isTV);
  }
  return new SealedChat(kit);
}

let chat: Promise<SealedChat> | undefined;

/** Rejects with words to show the person. */
export const sealedChat = () => (chat ??= open());

/** Null or missing in a family whose chat isn't sealed. */
export const isSealed = ({ sealedFor }: Pick<FamilyRoomView, "sealedFor">) =>
  typeof sealedFor === "string";

/** The family's messages with the chat opened, as far as this device can. */
export const openRoom = async (view: FamilyRoomView) =>
  isSealed(view) ? openRoomWith(view, sealedChat) : view;

/** What to send for a text, which only the family's devices can read. */
export const sealText = async (text: string, room: FamilyRoomView) =>
  (await sealedChat()).write(text, room.sealedFor ?? "", room.me.isGuardian);

/** Opened messages stay out of the phone's backup too. */
export function keepSealedRoom(room: FamilyRoomView) {
  store?.keepRoom(room);
}
export const keptSealedRoom = () => store?.room() ?? null;

/** Nobody is signed in any more, so nothing of the chat stays. */
export const forgetSealed = async () => {
  if (store) await alone(store.forgetAll);
};
