import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { isAppSecret, type AppSignInStatus } from "@/lib/auth/app-sign-in";
import { setSessionCookies } from "@/lib/auth/cookies";
import {
  AuthUnavailableError,
  establishFamily,
  getAuthConfig,
  redeemSignInCode,
} from "@/lib/auth/workos";

function reply(body: { status: AppSignInStatus; familyId?: string }) {
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/auth/app {code, codeVerifier}
 *
 * Finishes a sign-in that the phone and tablet app started. The tokens go into
 * HTTP-only cookies, which the phone keeps for the app as a browser would.
 *
 * Only JSON counts: a browser never lets another website send that here, so no
 * page can sign its visitors in as somebody else.
 */
export const POST = withApiHandler(async (request) => {
  const config = getAuthConfig();
  if (!config) throw new AuthUnavailableError("Sign-in isn't set up");

  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ status: "expired" });
  }
  const body: unknown = await request.json().catch(() => null);
  const { code, codeVerifier } = (body ?? {}) as Record<string, unknown>;
  if (typeof code !== "string" || !code || !isAppSecret(codeVerifier)) {
    return reply({ status: "expired" });
  }

  const tokens = await redeemSignInCode(config, code, codeVerifier);
  if (!tokens) return reply({ status: "expired" });
  const established = await establishFamily(config, tokens);
  if (!established) return reply({ status: "no_family" });

  const response = reply({
    status: "signed_in",
    familyId: established.session.organizationId,
  });
  setSessionCookies(response, established.tokens);
  return response;
});
