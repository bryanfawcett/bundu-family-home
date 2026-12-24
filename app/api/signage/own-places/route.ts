import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { ownPlaces } from "@/lib/signage/own-places";
import { logger } from "@/lib/utils/logger";

/**
 * GET /api/signage/own-places: {home, work}, each {name, lat, lon} or null.
 * Only ever those of the person who is signed in, to about a kilometre.
 */
export const GET = withSignIn(async (_request, { accessToken }) => {
  try {
    return reply(await ownPlaces(accessToken));
  } catch (error) {
    logger.warn("Could not read the places in a profile", {
      error: String(error),
    });
    return reply({ error: "Your places can't be read now" }, 503);
  }
});
