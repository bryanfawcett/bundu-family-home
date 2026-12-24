import { withApiHandler } from "@/lib/api/with-api-handler";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import { reply } from "@/lib/family/session";
import { installLinks } from "@/lib/install/links";

/** GET /api/family/install: where a family member installs the app from. */
export const GET = withApiHandler(async (request) => {
  const config = getAuthConfig();
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const session =
    config && accessToken ? await verifyAccessToken(config, accessToken) : null;
  if (!session) return reply({ error: "Sign in to continue" }, 401);
  return reply({ data: installLinks() });
});
