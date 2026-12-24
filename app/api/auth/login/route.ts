import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { setLoginCookie } from "@/lib/auth/cookies";
import { safeReturnPath, signInPath } from "@/lib/auth/paths";
import { getAuthConfig, signInUrl } from "@/lib/auth/workos";

/**
 * GET /api/auth/login?from=/family
 *
 * Sends a phone, tablet or computer to WorkOS's sign-in page. TVs use
 * /api/auth/device instead.
 */
export const GET = withApiHandler(async (request) => {
  const { origin, searchParams } = request.nextUrl;
  const returnTo = safeReturnPath(searchParams.get("from") ?? undefined);
  const config = getAuthConfig();
  if (!config) {
    const problem = signInPath({ problem: "unavailable", from: returnTo });
    return NextResponse.redirect(new URL(problem, origin));
  }

  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(
    signInUrl(config, {
      redirectUri: `${origin}/api/auth/callback`,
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
