import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  setSessionCookies,
} from "@/lib/auth/cookies";
import {
  DISPLAY_PATH,
  isPublicPath,
  LANDING_PATH,
  signInPath,
} from "@/lib/auth/paths";
import { guessScreenKind } from "@/lib/auth/screen-kind";
import {
  getAuthConfig,
  renewSession,
  verifyAccessToken,
  type Tokens,
} from "@/lib/auth/workos";
import { logger } from "@/lib/utils/logger";

/**
 * Nothing of a family opens before the device is signed in to it. When sign-in
 * isn't configured the app stays closed. The home address welcomes someone who
 * isn't signed in, and is the display for everyone who is.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();

  const config = getAuthConfig();
  let signedIn = false;
  let renewed: Tokens | undefined;

  if (config) {
    try {
      const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
      const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
      if (accessToken) {
        signedIn = (await verifyAccessToken(config, accessToken)) !== null;
      }
      if (!signedIn && refreshToken) {
        const established = await renewSession(config, refreshToken);
        signedIn = established !== null;
        renewed = established?.tokens;
      }
    } catch (error) {
      logger.error("Could not check the sign-in", error);
      return new NextResponse("Sign-in is unavailable. Try again shortly.", {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "10" },
      });
    }
  }

  if (!signedIn) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Sign in to continue" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (pathname !== LANDING_PATH) {
      const from = pathname + search;
      return NextResponse.redirect(new URL(signInPath({ from }), request.url));
    }
    // A TV goes straight to signing in: a remote is no way to read a page.
    const screen = guessScreenKind(request.headers.get("user-agent"));
    if (screen !== "browser") {
      return NextResponse.redirect(new URL(signInPath({}), request.url));
    }
    // The same address is the display once they have signed in.
    const landing = NextResponse.next();
    landing.headers.set("Cache-Control", "private, no-store");
    return landing;
  }

  if (pathname === LANDING_PATH) {
    const display = NextResponse.redirect(new URL(DISPLAY_PATH, request.url));
    if (renewed) setSessionCookies(display, renewed);
    return display;
  }

  if (!renewed) return NextResponse.next();

  // The page being rendered must see the renewed session as well.
  request.cookies.set(ACCESS_COOKIE, renewed.accessToken);
  request.cookies.set(REFRESH_COOKIE, renewed.refreshToken);
  const response = NextResponse.next({ request });
  setSessionCookies(response, renewed);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico$|icon-\\d+\\.png$|apple-icon\\.png$|manifest\\.webmanifest$|logo\\.png$|bundu_icon\\.svg$).*)",
  ],
};
