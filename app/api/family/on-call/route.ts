import { env } from "cloudflare:workers";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import type { OnCall } from "@/lib/calls/protocol";
import { reply } from "@/lib/family/session";

/**
 * GET /api/family/on-call: the names of who is on the family's call now, for
 * asking others to join. It doesn't join, and nobody on the call sees it.
 */
export const GET = withApiHandler(async (request) => {
  const config = getAuthConfig();
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const session =
    config && accessToken ? await verifyAccessToken(config, accessToken) : null;
  if (!session) return reply({ error: "Sign in to continue" }, 401);
  const data: OnCall = {
    names: await env.CALL_ROOM.getByName(session.organizationId).names(),
  };
  return reply({ data });
});
