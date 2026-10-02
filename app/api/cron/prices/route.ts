import { NextRequest, NextResponse } from "next/server";
import { fetchAllStockPrices } from "@/lib/services/price-fetcher";

/**
 * GET /api/cron/prices
 *
 * Vercel Cron Job endpoint for fetching stock prices.
 * Replaces the old PM2 price-fetcher background process.
 *
 * Cron schedules (configured in vercel.json):
 *   - Every 5 min during market hours (9:30-16:00 ET, Mon-Fri)
 *   - End-of-day at 16:30 ET (Mon-Fri)
 *   - Pre-market at 09:00 ET (Mon-Fri)
 *   - Weekend maintenance at 10:00 ET (Sat-Sun)
 *
 * Query params:
 *   - type=eod       → end-of-day fetch
 *   - type=premarket → pre-market fetch
 *   - type=weekend   → weekend maintenance
 *   - (none)         → market hours fetch (checks ET time window)
 */
export async function GET(request: NextRequest) {
  // Verify cron secret — Vercel sends it as Authorization: Bearer <secret>
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const type = request.nextUrl.searchParams.get("type");

  try {
    // For the default market-hours cron (no type param), check if we're
    // actually within the 9:30 AM – 4:00 PM ET trading window.
    if (!type) {
      const now = new Date();
      const etTime = new Date(
        now.toLocaleString("en-US", { timeZone: "America/New_York" }),
      );
      const hour = etTime.getHours();
      const minutes = etTime.getMinutes();

      const inMarketHours =
        (hour === 9 && minutes >= 30) ||
        (hour >= 10 && hour < 16) ||
        (hour === 16 && minutes === 0);

      if (!inMarketHours) {
        return NextResponse.json({
          message: "Outside market hours, skipping",
          etTime: etTime.toISOString(),
        });
      }
    }

    const result = await fetchAllStockPrices();

    return NextResponse.json({
      message: `Price fetch complete (${type || "market-hours"})`,
      ...result,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error("Cron price fetch error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
