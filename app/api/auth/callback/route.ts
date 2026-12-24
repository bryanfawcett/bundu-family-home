import { NextResponse, type NextRequest } from "next/server";
import {
  clearLoginCookie,
  LOGIN_COOKIE,
  readLoginCookie,
  setSessionCookies,
  type PendingLogin,
} from "@/lib/auth/cookies";
import { safeReturnPath, signInPath } from "@/lib/auth/paths";
import {
  establishFamily,
  getAuthConfig,
  redeemSignInCode,
  signOutUrl,
} from "@/lib/auth/workos";
import { logger } from "@/lib/utils/logger";

async function finish(
  request: NextRequest,
  login: PendingLogin | null,
): Promise<NextResponse> {
  const { origin, searchParams } = request.nextUrl;
  const from = safeReturnPath(login?.returnTo);
  const fail = (problem: string) =>
    NextResponse.redirect(new URL(signInPath({ problem, from }), origin));

  const config = getAuthConfig();
  if (!config) return fail("unavailable");
  // Only the browser that started this sign-in may finish it.
  if (!login?.state || searchParams.get("state") !== login.state) {
    return fail("expired");
  }
  const code = searchParams.get("code");
  if (!code) {
    const denied = searchParams.get("error") === "access_denied";
    return fail(denied ? "denied" : "unavailable");
  }

  const tokens = await redeemSignInCode(config, code, login.codeVerifier);
  if (!tokens) return fail("expired");

  const established = await establishFamily(config, tokens);
  if (!established) {
    // Signed out of WorkOS as well, or it would pick the same account again.
    const noFamily = `${origin}${signInPath({ problem: "no_family" })}`;
    return NextResponse.redirect(
      signOutUrl(tokens.accessToken, noFamily) ?? noFamily,
    );
  }

  const response = NextResponse.redirect(
    new URL(signInPath({ signedIn: true, from }), origin),
  );
  setSessionCookies(response, established.tokens);
  return response;
}

/**
 * GET /api/auth/callback
 *
 * Where WorkOS sends someone back after its sign-in page. This address is
 * listed on the app in WorkOS, which refuses any other.
 */
export async function GET(request: NextRequest) {
  const login = readLoginCookie(request.cookies.get(LOGIN_COOKIE)?.value);
  let response: NextResponse;
  try {
    response = await finish(request, login);
  } catch (error) {
    logger.error("Could not finish a sign-in", error);
    const from = safeReturnPath(login?.returnTo);
    response = NextResponse.redirect(
      new URL(
        signInPath({ problem: "unavailable", from }),
        request.nextUrl.origin,
      ),
    );
  }
  response.headers.set("Cache-Control", "no-store");
  clearLoginCookie(response);
  return response;
}
