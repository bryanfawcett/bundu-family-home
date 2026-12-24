import { NextRequest, NextResponse } from "next/server";
import { findPlaces } from "@/lib/signage/find-places";
import { pointFrom, type RequestGeo } from "@/lib/signage/location";
import { nameOfPlace } from "@/lib/signage/mukoko-weather";
import { logger } from "@/lib/utils/logger";

const MAX_WORDS = 80;

/**
 * GET /api/signage/places?q=        towns and suburbs by name: [{name, lat, lon}]
 * GET /api/signage/places?lat=&lon= what a place is called: {name}, or null
 *
 * Asked for the device, so that no other service sees its internet address.
 */
export async function GET(request: NextRequest & { geo?: RequestGeo }) {
  const { searchParams } = request.nextUrl;
  const words = searchParams.get("q")?.trim();
  const point = pointFrom(searchParams);
  if (words ? words.length > MAX_WORDS : !point) {
    return NextResponse.json(
      { error: "Send a name as q, or lat and lon" },
      { status: 400 },
    );
  }
  try {
    const answer = words
      ? await findPlaces(words, request.geo)
      : { name: await nameOfPlace(point!) };
    return NextResponse.json(answer, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    logger.warn("Could not look a place up", { error: String(error) });
    return NextResponse.json(
      { error: "Places can't be looked up now" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
