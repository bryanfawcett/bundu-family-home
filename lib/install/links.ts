import { GOOGLE_PLAY_TEST_URL } from "@/lib/data/install";

export const INSTALL_PATH = "/install";
/** Answers signed-in family members with `InstallLinks`. */
export const INSTALL_LINKS_PATH = "/api/family/install";
/** This browser has been offered the app after signing in. */
export const OFFERED_COOKIE = "app_offered";

/** Where a tester gets the app. Null where it can't be shared yet. */
export interface InstallLinks {
  android: string | null;
  apple: string | null;
}

/**
 * Google Play uses the public closed-track opt-in. Apple remains configured
 * separately until its distribution link can be shared.
 */
export const installLinks = (): InstallLinks => ({
  android: GOOGLE_PLAY_TEST_URL,
  apple: process.env.TESTFLIGHT_URL || null,
});

/**
 * What a browser is told about after signing in. It is told once, and again when
 * there is more to install: an iPhone household gets a new reason to look when
 * the link for Apple devices arrives. Null when there is nothing yet.
 */
export function offerNow({ android, apple }: InstallLinks): string | null {
  if (android && apple) return "2";
  return android || apple ? "1" : null;
}
