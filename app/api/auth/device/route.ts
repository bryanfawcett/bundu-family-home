import { reply } from "@/lib/api/reply";
import { setDeviceCookie } from "@/lib/auth/cookies";
import { withSignInLimit } from "@/lib/auth/with-sign-in-limit";
import { getAuthConfig, startDeviceSignIn } from "@/lib/auth/workos";

/**
 * POST /api/auth/device
 *
 * Starts a TV sign-in. Returns what the screen shows; the device code that
 * completes the sign-in stays in an HTTP-only cookie.
 */
export const POST = withSignInLimit(async () => {
  const config = getAuthConfig();
  if (!config) return reply({ error: "Sign-in is not set up" }, 503);
  const { deviceCode, ...shown } = await startDeviceSignIn(config);
  const response = reply(shown);
  setDeviceCookie(response, deviceCode, shown.expiresIn);
  return response;
});
