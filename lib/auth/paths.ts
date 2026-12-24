/**
 * Open without a family sign-in: signing in itself, the pages a visitor or an
 * app store reviewer needs, and the jobs that check CRON_SECRET on their own.
 */
const PUBLIC_PATHS = [
  "/sign-in",
  "/privacy",
  "/support",
  "/help",
  "/api/auth",
  "/api/cron",
  "/api/prices/fetch",
  "/api/health",
  // Browsers fetch what an installed app needs without the sign-in cookies.
  "/manifest.webmanifest",
  "/icons",
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/** The display: what a TV shows, and where everyone lands after signing in. */
export const DISPLAY_PATH = "/signage";

/** Where to go after signing in: a page of this app, never another site. */
export function safeReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return DISPLAY_PATH;
  }
  try {
    const url = new URL(value, "http://app.invalid");
    if (url.origin !== "http://app.invalid" || isPublicPath(url.pathname)) {
      return DISPLAY_PATH;
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return DISPLAY_PATH;
  }
}
