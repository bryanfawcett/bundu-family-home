import {
  APP_SIGNED_IN_URL,
  APP_STATE_PREFIX,
} from "../../../lib/auth/app-sign-in.ts";

/** Signing in on WorkOS's page: see lib/auth/app-sign-in.ts. */

export type Problem = "expired" | "denied" | "no_family" | "unavailable";

export const PROBLEMS: Record<Problem, { title: string; detail: string }> = {
  expired: {
    title: "That took too long",
    detail: "Press Sign in to try again.",
  },
  denied: {
    title: "Sign-in was cancelled",
    detail: "Press Sign in if you want to try again.",
  },
  no_family: {
    title: "That account isn't in a family here",
    detail:
      "Ask the person who set up your family to add you, or sign in with another account.",
  },
  unavailable: {
    title: "Sign-in isn't available right now",
    detail: "Check that you are online, then try again.",
  },
};

/** Base64 as it may appear in an address. */
export const addressSafe = (base64: string) =>
  base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

export const randomText = (bytes: Uint8Array) =>
  addressSafe(btoa(String.fromCharCode(...bytes)));

export const makeState = (bytes: Uint8Array) =>
  APP_STATE_PREFIX + randomText(bytes);

/** What came back from the sign-in page, for the sign-in this app started. */
export function readAnswer(
  address: string,
  state: string,
): { code: string } | { problem: Problem } {
  const [page, query] = address.split("?");
  if (page !== APP_SIGNED_IN_URL) return { problem: "unavailable" };
  const answer = new URLSearchParams(query);
  // Another sign-in's answer, which someone could have sent here.
  if (answer.get("state") !== state) return { problem: "expired" };
  const code = answer.get("code");
  if (code) return { code };
  return {
    problem: answer.get("problem") === "denied" ? "denied" : "unavailable",
  };
}
