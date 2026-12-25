import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { withFamily } from "@/lib/family/session";
import { readShares } from "@/lib/signage/shares";

/** GET /api/family/stocks: the shares this family follows. */
export const GET = withFamily(async (_request, family) =>
  reply({ data: await family.shares() }),
);

/** PUT /api/family/stocks {symbols}. Null goes back to the usual ones. */
export const PUT = withFamily(async (request, family) => {
  const { symbols } = await readBody(request);
  const shares = symbols === null ? null : readShares(symbols);
  if (symbols !== null && !shares) {
    return reply(
      {
        error: `That can't be saved. ${SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS} shares is the most.`,
      },
      400,
    );
  }
  await family.setShares(shares);
  return reply({ message: "saved" });
}, "Only a parent can choose the shares");
