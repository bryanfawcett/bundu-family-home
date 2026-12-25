import { env } from "cloudflare:workers";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";

/**
 * POST /api/family/deletion: asks us to delete the caller's own account. It
 * also works for someone who has no place in the family's chat yet.
 */
export const POST = withSignIn(async (_request, { session }) => {
  const room = env.FAMILY_ROOM.getByName(session.organizationId);
  await room.askForDeletion(session.userId);
  return reply({ message: "received" }, 201);
});

/** DELETE /api/family/deletion: the caller keeps their account after all. */
export const DELETE = withSignIn(async (_request, { session }) => {
  const room = env.FAMILY_ROOM.getByName(session.organizationId);
  await room.cancelDeletion(session.userId);
  return reply({ message: "cancelled" });
});
