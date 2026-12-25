import { findShares } from "@/lib/api/stocks";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { readText } from "@/lib/family/messages";
import { readShares } from "@/lib/signage/shares";
import { logger } from "@/lib/utils/logger";

const MAX_WORDS = 80;

/**
 * GET /api/signage/stocks/search?q=: shares by company name or symbol. Asked
 * for the device, so that the price source learns nothing about who asks.
 */
export const GET = withSignIn(async (request) => {
  const words = readText(request.nextUrl.searchParams.get("q"), MAX_WORDS);
  if (!words) return reply({ error: "Send a name as q" }, 400);
  try {
    const found = await findShares(words);
    // Never offer one that couldn't be saved.
    return reply({ found: found.filter(({ symbol }) => readShares([symbol])) });
  } catch (error) {
    logger.warn("Could not look shares up", { error: String(error) });
    return reply({ error: "Shares can't be looked up now" }, 503);
  }
});
