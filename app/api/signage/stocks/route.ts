import { env } from "cloudflare:workers";
import { getQuotes } from "@/lib/api/stocks";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { usualShares } from "@/lib/signage/shares";

/** GET /api/signage/stocks: today's price of each share the family follows. */
export const GET = withSignIn(async (_request, { session }) => {
  const chosen = await env.FAMILY_ROOM.getByName(
    session.organizationId,
  ).shares();
  const symbols = chosen ?? usualShares();
  return reply({ symbols, stocks: await getQuotes(symbols) });
});
