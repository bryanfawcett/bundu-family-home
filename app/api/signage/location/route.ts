import { NextRequest, NextResponse } from "next/server";
import { locationFromGeo, type RequestGeo } from "@/lib/signage/location";

/**
 * GET /api/signage/location
 *
 * The display's approximate location as Cloudflare sees it, so no third-party
 * IP lookup. vinext puts it on `request.geo`; Next.js itself has no such field.
 * Returns `{ lat, lon, name, source }`, where `source` is `"ip"` or
 * `"fallback"`; the client never persists a fallback.
 */
export function GET(request: NextRequest & { geo?: RequestGeo }) {
  return NextResponse.json(locationFromGeo(request.geo), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
