import { env } from "cloudflare:workers";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import type { OnCall } from "@/lib/calls/protocol";

/**
 * GET /api/family/on-call: the names of who is on the family's call now, for
 * asking others to join. It doesn't join, and nobody on the call sees it.
 */
export const GET = withSignIn(async (_request, { session }) => {
  const data: OnCall = {
    names: await env.CALL_ROOM.getByName(session.organizationId).names(),
  };
  return reply({ data });
});
