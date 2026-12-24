import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { isAppSecret, isAppState } from "@/lib/auth/app-sign-in";
import { setLoginCookie } from "@/lib/auth/cookies";
import { safeReturnPath, signInPath } from "@/lib/auth/paths";
import { getAuthConfig, signInUrl } from "@/lib/auth/workos";

/**
 * GET /api/auth/login?from=/family
 *
 * Sends a phone, tablet or computer to WorkOS's sign-in page. TVs use
 * /api/auth/device instead. The phone and tablet app brings its own `state` and
 * `code_challenge` (see lib/auth/app-sign-in.ts).
 */
export const GET = withApiHandler(async (request) => {
  const { origin, searchParams } = request.nextUrl;
  const returnTo = safeReturnPath(searchParams.get("from") ?? undefined);
  const config = getAuthConfig();
  if (!config) {
    const problem = signInPath({ problem: "unavailable", from: returnTo });
    return NextResponse.redirect(new URL(problem, origin));
  }

  const redirectUri = `${origin}/api/auth/callback`;
  const appState = searchParams.get("state");
  const appChallenge = searchParams.get("code_challenge");
  if (isAppState(appState) && isAppSecret(appChallenge)) {
    const toWorkos = NextResponse.redirect(
      signInUrl(config, {
        redirectUri,
        state: appState,
        codeChallenge: appChallenge,
        // Signing out of the app leaves the phone's browser as it was.
        askAgain: true,
      }),
    );
    toWorkos.headers.set("Cache-Control", "no-store");
    return toWorkos;
  }

  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(
    signInUrl(config, {
      redirectUri,
      state,
      codeChallenge: createHash("sha256")
        .update(codeVerifier)
        .digest("base64url"),
    }),
  );
  response.headers.set("Cache-Control", "no-store");
  setLoginCookie(response, { state, codeVerifier, returnTo });
  return response;
});
