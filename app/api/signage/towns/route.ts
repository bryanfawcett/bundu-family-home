import { NextRequest, NextResponse } from "next/server";
import type { RequestGeo } from "@/lib/signage/location";
import towns from "@/lib/signage/towns.json";

/**
 * GET /api/signage/towns
 *
 * The biggest towns of the country that Cloudflare sees the device in, so that
 * someone with only a TV remote can pick theirs. The list comes from GeoNames
 * (CC BY 4.0), and nothing about the device leaves this Worker.
 */
export function GET(request: NextRequest & { geo?: RequestGeo }) {
  const all = towns as unknown as Record<string, [string, number, number][]>;
  const country = request.geo?.country ?? "";
  const here = Object.hasOwn(all, country) ? all[country] : [];
  return NextResponse.json(
    here
      .map(([name, lat, lon]) => ({ name, lat, lon }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
