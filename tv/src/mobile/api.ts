import { Platform } from "react-native";
import { File } from "expo-file-system";
import { openBrowserAsync } from "expo-web-browser";
import { ON_CALL_PATH, type OnCall } from "../../../lib/calls/protocol";
import type {
  FamilyMessage,
  FamilyRoomView,
  Photo,
} from "../../../lib/family/messages";
import type { PushDevice } from "../../../lib/family/notifications";
import { coverRudeWords } from "../../../lib/family/word-filter";
import type { OwnAddresses } from "../../../lib/family/address-types";
import type { FamilyStatus } from "../../../lib/family/status-type";
import type { AppSignInStatus } from "../../../lib/auth/app-sign-in";
import { SignedOutError } from "../apple/api";
import { SAMPLE, sampleSignOut } from "../apple/sample";
import { HOME_ORIGIN } from "../home";
import { openRoom } from "../seal";
import * as sample from "./sample";

/** What only a phone or tablet asks the family home. The rest is in ../apple/api. */

const TIMEOUT_MS = 15_000;
/** A photo takes longer on a slow connection. */
const PHOTO_TIMEOUT_MS = 90_000;
const PHONES = "/api/family/notifications";
const CANNOT_LOAD = "Can't load your family's messages. Trying again soon.";
const OFFLINE = "That didn't go through. Check your connection.";

export type Method = "GET" | "POST" | "PUT" | "DELETE";

/** The phone keeps the sign-in cookies, which this code can't read. */
async function ask(method: Method, path: string, body?: object) {
  const isForm = body instanceof FormData;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    isForm ? PHOTO_TIMEOUT_MS : TIMEOUT_MS,
  );
  try {
    const response = await fetch(HOME_ORIGIN + path, {
      method,
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
      ...(isForm
        ? { body }
        : body && {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
    const answer = await response.json().catch(() => null);
    return { status: response.status, ok: response.ok, answer };
  } finally {
    clearTimeout(timer);
  }
}

export async function finishSignIn(
  code: string,
  codeVerifier: string,
): Promise<{ status: AppSignInStatus; familyId?: string }> {
  const { ok, status, answer } = await ask("POST", "/api/auth/app", {
    code,
    codeVerifier,
  });
  if (!ok || !answer) throw new Error(`Sign-in: ${status}`);
  return answer;
}

/** Signs this phone out. */
export async function endSession() {
  if (SAMPLE) return sampleSignOut();
  const { ok, status, answer } = await ask("POST", "/api/auth/sign-out");
  if (!ok) throw new Error(`Sign-out: ${status}`);
  // Android signs in in the person's own browser, which would still know them.
  if (Platform.OS === "android" && answer?.next) {
    await openBrowserAsync(answer.next).catch(() => {});
  }
}

/** An older app can still send a rude word. */
const cover = (message: FamilyMessage) => ({
  ...message,
  text: coverRudeWords(message.text),
});

/** Rejects with words to show the person. */
export async function fetchRoom(chat: number): Promise<FamilyRoomView> {
  if (SAMPLE) return openRoom(await sample.room());
  const { ok, status, answer } = await ask(
    "GET",
    `/api/family/messages?chat=${chat}`,
  ).catch(() => {
    throw new Error(CANNOT_LOAD);
  });
  if (status === 401) throw new SignedOutError();
  if (ok && answer) {
    // A locked text can only be looked at once it is open.
    const room = await openRoom(answer.data);
    return {
      ...room,
      chat: room.chat.map(cover),
      notices: room.notices.map(cover),
    };
  }
  // These two come with words for the person; anything else is a fault.
  const explained = status === 403 || status === 503;
  throw new Error((explained && answer?.error) || CANNOT_LOAD);
}

/** A photo in the chat. The phone shows its sign-in when it asks for it. */
export const photoSource = ({ id }: Photo) =>
  SAMPLE
    ? sample.PHOTO
    : { uri: `${HOME_ORIGIN}/api/family/photos?id=${encodeURIComponent(id)}` };

export async function fetchStatus(): Promise<FamilyStatus> {
  if (SAMPLE) return sample.status();
  const { ok, status, answer } = await ask("GET", "/api/family/me");
  if (status === 401) throw new SignedOutError();
  if (!ok || !answer) throw new Error(`Status: ${status}`);
  return answer.data;
}

/** The person's own home and work address. Never kept on the phone. */
export async function fetchAddresses(): Promise<OwnAddresses> {
  if (SAMPLE) return sample.addresses();
  const { ok, status, answer } = await ask("GET", "/api/family/addresses");
  if (status === 401) throw new SignedOutError();
  if (!ok || !answer) throw new Error(`Addresses: ${status}`);
  return answer.data;
}

/** Who is on the family's call now, without joining it. */
export async function fetchOnCall(): Promise<string[]> {
  if (SAMPLE) return sample.ON_CALL;
  const { ok, status, answer } = await ask("GET", ON_CALL_PATH);
  if (status === 401) throw new SignedOutError();
  if (!ok || !answer) throw new Error(`On call: ${status}`);
  return (answer.data as OnCall).names;
}

/** Renews an expired sign-in, before a live connection that can't. */
export async function checkSignedIn() {
  if (SAMPLE) return;
  const { ok, status } = await ask("GET", "/api/family/signed-in");
  if (status === 401) throw new SignedOutError();
  if (!ok) throw new Error(`Signed in: ${status}`);
}

/** This phone or tablet hears of what happens in the family from now on. */
export async function savePhone(device: PushDevice) {
  const { ok, status } = await ask("PUT", PHONES, device);
  if (status === 401) throw new SignedOutError();
  if (!ok) throw new Error(`Notifications: ${status}`);
}

export async function forgetPhone(token: string) {
  const { ok, status } = await ask("DELETE", PHONES, { token });
  if (!ok) throw new Error(`Notifications: ${status}`);
}

/** Sends a photo from pickPhoto, with its words. */
export function photoForm(uri: string, text: string, replyTo?: string) {
  const form = new FormData();
  form.append("photo", new File(uri), "photo.jpg");
  form.append("text", text);
  if (replyTo) form.append("replyTo", replyTo);
  return form;
}

/** Changes something in the family. Rejects with words to show the person. */
export async function changeRoom(
  method: Exclude<Method, "GET">,
  path: string,
  body?: object,
) {
  if (SAMPLE) return sample.change(method, path, body);
  const result = await ask(method, `/api/family/${path}`, body).catch(() => {
    throw new Error(OFFLINE);
  });
  if (result.status === 401) throw new SignedOutError(OFFLINE);
  if (result.ok) return;
  const said = result.answer?.error;
  throw new Error(result.status < 500 && said ? said : OFFLINE);
}
