import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { isFarFromClock } from "@/lib/signage/daylight";
import { guessPlace, hoursAhead } from "@/lib/signage/guess-place";
import type { RequestGeo, SignageLocation } from "@/lib/signage/location";
import { ownPlaces } from "@/lib/signage/own-places";
import { logger } from "@/lib/utils/logger";

/**
 * GET /api/signage/location[?tz=Africa/Harare]
 *
 * Where the device is, when nobody has said. That is the home in the profile of
 * whoever signed it in, unless the device's clock is set for another part of
 * the world: a TV at a grandparent's isn't at home. Otherwise it is a guess
 * from what Cloudflare knows of its internet address (vinext puts that on
 * `request.geo`; Next.js has no such field) and from its own time zone.
 *
 * Returns `{ lat, lon, name, source }`, where `source` is `"home"`, `"ip"` for
 * a guess and `"fallback"` for none; the client never persists a fallback. A
 * guess has `unsure` when the profile couldn't be read, so that a display which
 * already knows the home keeps it.
 */
export async function GET(request: NextRequest & { geo?: RequestGeo }) {
  const timeZone = request.nextUrl.searchParams.get("tz");
  let place: SignageLocation = guessPlace(request.geo, timeZone).place;

  // proxy.ts has checked it, and the servers API does so again.
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  if (accessToken) {
    try {
      const { home } = await ownPlaces(accessToken);
      const clock = timeZone ? hoursAhead(timeZone) : null;
      if (home && (clock === null || !isFarFromClock(clock, home))) {
        place = { ...home, source: "home" };
      }
    } catch (error) {
      logger.warn("Could not read the home in a profile", {
        error: String(error),
      });
      place = { ...place, unsure: true };
    }
  }
  return NextResponse.json(place, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
