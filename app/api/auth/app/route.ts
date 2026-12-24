import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { isAppSecret, type AppSignInStatus } from "@/lib/auth/app-sign-in";
import { setSessionCookies } from "@/lib/auth/cookies";
import { withSignInLimit } from "@/lib/auth/with-sign-in-limit";
import {
  AuthUnavailableError,
  establishFamily,
  getAuthConfig,
  redeemSignInCode,
} from "@/lib/auth/workos";

const tell = (body: { status: AppSignInStatus; familyId?: string }) =>
  reply(body);

/**
 * POST /api/auth/app {code, codeVerifier}
 *
 * Finishes a sign-in that the phone and tablet app started. The tokens go into
 * HTTP-only cookies, which the phone keeps for the app as a browser would.
 *
 * Only JSON counts: a browser never lets another website send that here, so no
 * page can sign its visitors in as somebody else.
 */
export const POST = withSignInLimit(async (request) => {
  const config = getAuthConfig();
  if (!config) throw new AuthUnavailableError("Sign-in isn't set up");

  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return tell({ status: "expired" });
  }
  const { code, codeVerifier } = await readBody(request);
  if (typeof code !== "string" || !code || !isAppSecret(codeVerifier)) {
    return tell({ status: "expired" });
  }

  const tokens = await redeemSignInCode(config, code, codeVerifier);
  if (!tokens) return tell({ status: "expired" });
  const established = await establishFamily(config, tokens);
  if (!established) return tell({ status: "no_family" });

  const response = tell({
    status: "signed_in",
    familyId: established.session.organizationId,
  });
  setSessionCookies(response, established.tokens);
  return response;
});
