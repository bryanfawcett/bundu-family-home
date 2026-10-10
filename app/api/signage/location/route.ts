import { NextRequest, NextResponse } from "next/server";
import { locationFromGeoHeaders } from "@/lib/signage/location";

/**
 * GET /api/signage/location
 *
 * The display's approximate location from Vercel's request geo headers, so no
 * third-party IP lookup (the old ipapi.co call was rate-limited from Vercel and
 * fell back to London). Returns `{ lat, lon, name, source }`, where `source`
 * is `"ip"` or `"fallback"`; the client never persists a fallback.
 */
export function GET(request: NextRequest) {
  const location = locationFromGeoHeaders(request.headers);
  return NextResponse.json(location, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
