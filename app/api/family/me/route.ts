import { env } from "cloudflare:workers";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { readAccount } from "@/lib/auth/account-security";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import { reply } from "@/lib/family/session";
import type { FamilyStatus } from "@/lib/family/status-type";
import { logger } from "@/lib/utils/logger";

/**
 * GET /api/family/me: who is signed in, and who is in their family. It never
 * reaches the messages, so it also answers someone who isn't in yet.
 */
export const GET = withApiHandler(async (request) => {
  const config = getAuthConfig();
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const session =
    config && accessToken ? await verifyAccessToken(config, accessToken) : null;
  if (!accessToken || !session) {
    return reply({ error: "Sign in to continue" }, 401);
  }
  const [account, room] = await Promise.all([
    readAccount(accessToken).catch((error) => {
      logger.error("Could not read who is signed in", error);
      return { name: null, email: null, familyName: null };
    }),
    env.FAMILY_ROOM.getByName(session.organizationId).look(),
  ]);
  const data: FamilyStatus = {
    ...account,
    isParent: session.isGuardian,
    here: room.members.map(({ name }) => name),
    waiting: room.waiting
      .filter(({ userId }) => userId !== session.userId)
      .map(({ name }) => name),
  };
  return reply({ data });
});
