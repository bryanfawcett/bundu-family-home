/**
 * The phone and tablet app signs in on the same WorkOS page as a browser, and
 * WorkOS sends the person back to the same address. The app makes the state and
 * the code verifier itself, so `/api/auth/callback` hands the code over to it.
 * The verifier never leaves the app until it redeems the code at
 * `/api/auth/app`, so a code that ends up anywhere else opens nothing.
 *
 * The app uses this file too (tv/src/mobile), so it can't use anything of a
 * server's or a browser's.
 */

/** Only the app answers to this. It is the app's own id in both stores. */
export const APP_SIGNED_IN_URL = "family.bundu.home://signed-in";

/** Marks a sign-in as the app's. What follows is 32 random bytes. */
export const APP_STATE_PREFIX = "app.";

const RANDOM = "[A-Za-z0-9_-]{43}";
const STATE = new RegExp(`^${APP_STATE_PREFIX.replace(".", "\\.")}${RANDOM}$`);
const SECRET = new RegExp(`^${RANDOM}$`);

export const isAppState = (value: unknown): value is string =>
  typeof value === "string" && STATE.test(value);

/** A code challenge and a code verifier look the same. */
export const isAppSecret = (value: unknown): value is string =>
  typeof value === "string" && SECRET.test(value);

/** What the app is told when a sign-in ends, in `status`. */
export type AppSignInStatus = "signed_in" | "expired" | "no_family";
