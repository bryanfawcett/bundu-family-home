import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import {
  checkEmailCode,
  finishTwoFactor,
  readSecurity,
  removePasskey,
  sendEmailCode,
  startTwoFactor,
  stopTwoFactor,
  type Change,
} from "@/lib/auth/account-security";
import {
  ACCESS_COOKIE,
  ELEVATED_COOKIE,
  setElevatedCookie,
} from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";

const answer = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** proxy.ts has checked the sign-in; this checks again before acting on it. */
async function signedInToken(): Promise<string | null> {
  const config = getAuthConfig();
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!config || !accessToken) return null;
  return (await verifyAccessToken(config, accessToken)) && accessToken;
}

/** GET /api/security: how the signed-in person signs in. */
export const GET = withApiHandler(async () => {
  const accessToken = await signedInToken();
  if (!accessToken) return answer({ error: "Sign in to continue" }, 401);
  return answer(await readSecurity(accessToken));
});

const text = (value: unknown) =>
  typeof value === "string" ? value.trim().slice(0, 200) : "";

/** POST /api/security: one change to how the signed-in person signs in. */
export const POST = withApiHandler(async (request) => {
  const accessToken = await signedInToken();
  if (!accessToken) return answer({ error: "Sign in to continue" }, 401);

  const body = await request.json().catch(() => null);
  const challengeId = text(body?.challengeId);
  const code = text(body?.code).replace(/\s/g, "");

  if (body?.action === "send-code") {
    return result(await sendEmailCode(accessToken));
  }
  if (body?.action === "check-code") {
    const checked = await checkEmailCode(accessToken, challengeId, code);
    if (!checked.ok) return result(checked);
    const response = answer({ ok: true });
    setElevatedCookie(response, checked.elevatedToken, checked.expiresAt);
    return response;
  }

  const elevated = (await cookies()).get(ELEVATED_COOKIE)?.value;
  if (!elevated) return result({ ok: false, reason: "confirm" });
  switch (body?.action) {
    case "start-two-factor":
      return result(await startTwoFactor(accessToken, elevated));
    case "finish-two-factor":
      return result(
        await finishTwoFactor(accessToken, elevated, challengeId, code),
      );
    case "stop-two-factor":
      return result(await stopTwoFactor(accessToken, elevated));
    case "remove-passkey":
      return result(
        await removePasskey(accessToken, elevated, text(body.passkeyId)),
      );
    default:
      return answer({ error: "Unknown action" }, 400);
  }
});

function result(change: Change) {
  return answer(change, change.ok ? 200 : 409);
}
