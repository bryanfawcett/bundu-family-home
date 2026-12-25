import { env } from "cloudflare:workers";
import { reply } from "@/lib/api/reply";
import { readAccount } from "@/lib/auth/account-security";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { readOwnName } from "@/lib/family/campfire";
import { realName } from "@/lib/family/names";
import type { FamilyStatus } from "@/lib/family/status-type";
import { logger } from "@/lib/utils/logger";

/**
 * GET /api/family/me: who is signed in, and who is in their family. It never
 * reaches the messages, so it also answers someone who isn't in yet.
 */
export const GET = withSignIn(async (_request, { session, accessToken }) => {
  const [account, name, room] = await Promise.all([
    readAccount(accessToken).catch((error) => {
      logger.error("Could not read who is signed in", error);
      return { name: null, email: null, familyName: null };
    }),
    readOwnName(accessToken).catch((error) => {
      logger.error("Could not read someone's name", error);
      return null;
    }),
    env.FAMILY_ROOM.getByName(session.organizationId).look(),
  ]);
  const data: FamilyStatus = {
    ...account,
    // WorkOS can be behind, and gives an email where there is no name.
    name: name ?? realName(account.name),
    isParent: session.isGuardian,
    here: room.members.map(({ name }) => name),
    waiting: room.waiting
      .filter(({ userId }) => userId !== session.userId)
      .map(({ name }) => name),
    askedToDelete:
      room.deletions.find(({ userId }) => userId === session.userId)?.askedAt ??
      null,
  };
  return reply({ data });
});
