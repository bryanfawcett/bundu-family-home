import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  setSessionCookies,
} from "@/lib/auth/cookies";
import { isPublicPath } from "@/lib/auth/paths";
import {
  getAuthConfig,
  renewSession,
  verifyAccessToken,
  type Tokens,
} from "@/lib/auth/workos";
import { logger } from "@/lib/utils/logger";

/**
 * Nothing in the app opens before the device is signed in to a family. When
 * sign-in isn't configured the app stays closed.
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
    const signIn = new URL("/sign-in", request.url);
    if (pathname !== "/") signIn.searchParams.set("from", pathname + search);
    return NextResponse.redirect(signIn);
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
