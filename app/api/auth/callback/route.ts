import { NextResponse, type NextRequest } from "next/server";
import { APP_SIGNED_IN_URL, isAppState } from "@/lib/auth/app-sign-in";
import {
  setOfferedCookie,
  clearLoginCookie,
  LOGIN_COOKIE,
  readLoginCookie,
  setSessionCookies,
  type PendingLogin,
} from "@/lib/auth/cookies";
import { safeReturnPath, signInPath } from "@/lib/auth/paths";
import { mayTrySignIn } from "@/lib/auth/with-sign-in-limit";
import {
  establishFamily,
  getAuthConfig,
  redeemSignInCode,
  signOutUrl,
} from "@/lib/auth/workos";
import {
  INSTALL_PATH,
  installLinks,
  OFFERED_COOKIE,
  offerNow,
} from "@/lib/install/links";
import { needsName, WELCOME_PATH } from "@/lib/family/welcome";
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

  if (!(await mayTrySignIn(request))) return fail("unavailable");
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

  // The first time someone signs in here, they are offered the app on the way.
  const offer = offerNow(installLinks());
  const isNew =
    offer !== null && request.cookies.get(OFFERED_COOKIE)?.value !== offer;
  const after = isNew
    ? `${INSTALL_PATH}?from=${encodeURIComponent(from)}`
    : from;
  const next = (await needsName(established.tokens.accessToken))
    ? `${WELCOME_PATH}?from=${encodeURIComponent(after)}`
    : after;
  const response = NextResponse.redirect(
    new URL(signInPath({ signedIn: true, from: next }), origin),
  );
  setSessionCookies(response, established.tokens);
  if (isNew) setOfferedCookie(response, offer);
  return response;
}

/** Hands a sign-in back to the phone and tablet app, which finishes it. */
function returnToApp(state: string, searchParams: URLSearchParams) {
  const answer = new URLSearchParams({ state });
  const code = searchParams.get("code");
  if (code) answer.set("code", code);
  else {
    const denied = searchParams.get("error") === "access_denied";
    answer.set("problem", denied ? "denied" : "unavailable");
  }
  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: `${APP_SIGNED_IN_URL}?${answer}`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * GET /api/auth/callback
 *
 * Where WorkOS sends someone back after its sign-in page. This address is
 * listed on the app in WorkOS, which refuses any other.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const state = searchParams.get("state");
  if (isAppState(state)) return returnToApp(state, searchParams);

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
