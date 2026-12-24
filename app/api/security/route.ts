import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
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
import { ELEVATED_COOKIE, setElevatedCookie } from "@/lib/auth/cookies";
import { withSignIn } from "@/lib/auth/with-sign-in";

/** GET /api/security: how the signed-in person signs in. */
export const GET = withSignIn(async (_request, { accessToken }) =>
  reply(await readSecurity(accessToken)),
);

const text = (value: unknown) =>
  typeof value === "string" ? value.trim().slice(0, 200) : "";

/** POST /api/security: one change to how the signed-in person signs in. */
export const POST = withSignIn(async (request, { accessToken }) => {
  const body = await readBody(request);
  const challengeId = text(body.challengeId);
  const code = text(body.code).replace(/\s/g, "");

  if (body.action === "send-code") {
    return result(await sendEmailCode(accessToken));
  }
  if (body.action === "check-code") {
    const checked = await checkEmailCode(accessToken, challengeId, code);
    if (!checked.ok) return result(checked);
    const response = reply({ ok: true });
    setElevatedCookie(response, checked.elevatedToken, checked.expiresAt);
    return response;
  }

  const elevated = request.cookies.get(ELEVATED_COOKIE)?.value;
  if (!elevated) return result({ ok: false, reason: "confirm" });
  switch (body.action) {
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
      return reply({ error: "Unknown action" }, 400);
  }
});

function result(change: Change) {
  return reply(change, change.ok ? 200 : 409);
}
