/**
 * Open without a family sign-in: signing in itself, and the pages a visitor or
 * an app store reviewer needs.
 */
const PUBLIC_PATHS = [
  "/sign-in",
  "/privacy",
  "/terms",
  "/support",
  "/help",
  "/api/auth",
  "/api/health",
  // Browsers fetch what an installed app needs without the sign-in cookies.
  "/manifest.webmanifest",
  "/icons",
  // The paintings behind the landing page and signing in. The page /themes and
  // the themes a family uploads stay closed.
  "/themes/african-christmas",
  "/themes/new-year",
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * What someone sees before they sign in. Whoever is signed in goes on to the
 * display instead: see proxy.ts.
 */
export const LANDING_PATH = "/";

export const SIGN_IN_PATH = "/sign-in";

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

/** The sign-in screen, with what it should say and where to go afterwards. */
export function signInPath(options: {
  from?: string;
  problem?: string;
  signedIn?: boolean;
}): string {
  const query = new URLSearchParams();
  if (options.problem) query.set("problem", options.problem);
  if (options.signedIn) query.set("signed_in", "1");
  if (options.from) query.set("from", options.from);
  const search = query.toString();
  return search ? `${SIGN_IN_PATH}?${search}` : SIGN_IN_PATH;
}
