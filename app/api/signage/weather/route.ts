import { NextRequest, NextResponse } from "next/server";
import { pointFrom } from "@/lib/signage/location";
import { weatherAt } from "@/lib/signage/mukoko-weather";
import { logger } from "@/lib/utils/logger";

/**
 * GET /api/signage/weather?lat=&lon=
 *
 * The weather from Mukoko Weather, over a private link between the two Workers.
 * It answers 503 rather than wait long or guess, so a display can keep the last
 * weather it had.
 */
export async function GET(request: NextRequest) {
  const point = pointFrom(request.nextUrl.searchParams);
  if (!point) {
    return NextResponse.json({ error: "Send lat and lon" }, { status: 400 });
  }
  try {
    return NextResponse.json(await weatherAt(point), {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    logger.warn("No weather", { error: String(error) });
    return NextResponse.json(
      { error: "Weather is not available" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
