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
 * Set in Cloudflare, not here: the links are for invited testers only, and this
 * code is public.
 */
export const installLinks = (): InstallLinks => ({
  android: process.env.PLAY_TEST_URL || null,
  apple: process.env.TESTFLIGHT_URL || null,
});

/** Whether there is an app to offer to this browser. */
export function hasAppFor(userAgent: string, links: InstallLinks): boolean {
  return /iPhone|iPad|iPod/.test(userAgent)
    ? links.apple !== null
    : links.android !== null || links.apple !== null;
}
