import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import {
  clearDeviceCookie,
  DEVICE_COOKIE,
  setSessionCookies,
} from "@/lib/auth/cookies";
import {
  establishFamily,
  getAuthConfig,
  pollDeviceSignIn,
} from "@/lib/auth/workos";

function reply(body: Record<string, string>) {
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/auth/device/poll
 *
 * Asks whether the person has approved this TV yet. Tokens never reach the
 * page: they go straight into HTTP-only cookies.
 */
export const POST = withApiHandler(async (request) => {
  const config = getAuthConfig();
  const deviceCode = request.cookies.get(DEVICE_COOKIE)?.value;
  if (!config || !deviceCode) return reply({ status: "expired" });

  const result = await pollDeviceSignIn(config, deviceCode);
  if (result.status !== "authorized") return reply({ status: result.status });

  const established = await establishFamily(config, result.tokens);
  if (!established) {
    const refused = reply({ status: "no_family" });
    clearDeviceCookie(refused);
    return refused;
  }

  const response = reply({
    status: "signed_in",
    familyId: established.session.organizationId,
  });
  clearDeviceCookie(response);
  setSessionCookies(response, established.tokens);
  return response;
});
