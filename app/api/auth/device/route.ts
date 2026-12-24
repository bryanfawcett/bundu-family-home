import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { setDeviceCookie } from "@/lib/auth/cookies";
import { getAuthConfig, startDeviceSignIn } from "@/lib/auth/workos";

/**
 * POST /api/auth/device
 *
 * Starts a TV sign-in. Returns what the screen shows; the device code that
 * completes the sign-in stays in an HTTP-only cookie.
 */
export const POST = withApiHandler(async () => {
  const config = getAuthConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Sign-in is not set up" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const { deviceCode, ...shown } = await startDeviceSignIn(config);
  const response = NextResponse.json(shown, {
    headers: { "Cache-Control": "no-store" },
  });
  setDeviceCookie(response, deviceCode, shown.expiresIn);
  return response;
});
