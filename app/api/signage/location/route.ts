import { NextRequest, NextResponse } from "next/server";
import { guessPlace } from "@/lib/signage/guess-place";
import type { RequestGeo } from "@/lib/signage/location";

/**
 * GET /api/signage/location[?tz=Africa/Harare]
 *
 * Roughly where the device is, from what Cloudflare knows of its internet
 * address (vinext puts that on `request.geo`; Next.js has no such field) and
 * from its own time zone. No other service is asked. Returns
 * `{ lat, lon, name, source }`, where `source` is `"ip"` for a guess and
 * `"fallback"` for none; the client never persists a fallback.
 */
export function GET(request: NextRequest & { geo?: RequestGeo }) {
  const timeZone = request.nextUrl.searchParams.get("tz");
  return NextResponse.json(guessPlace(request.geo, timeZone).place, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
