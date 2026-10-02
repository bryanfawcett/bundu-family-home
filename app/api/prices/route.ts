import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS } from "@/lib/config/constants";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { validateTicker, validateDateFormat } from "@/lib/types/api";
import { findStockPrices } from "@/lib/db/supabase";
import type { ApiResponse, StockPricePoint } from "@/lib/types/api";

/**
 * GET /api/prices?ticker=AAPL&from=2024-01-01&to=2024-12-31&limit=365
 * Fetch historical prices for a ticker from Supabase
 */
export const GET = withApiHandler(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const ticker = searchParams.get("ticker");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const limitParam = searchParams.get("limit");

  if (!ticker) {
    return NextResponse.json(
      { error: "Ticker parameter is required" },
      { status: 400 },
    );
  }

  if (!validateTicker(ticker)) {
    return NextResponse.json(
      { error: "Invalid ticker symbol format" },
      { status: 400 },
    );
  }

  let limit: number = API_LIMITS.DEFAULT_PRICE_HISTORY_LIMIT;
  if (limitParam) {
    const parsedLimit = parseInt(limitParam, 10);
    if (isNaN(parsedLimit) || parsedLimit < 1) {
      return NextResponse.json(
        { error: "Limit must be a positive integer" },
        { status: 400 },
      );
    }
    if (parsedLimit > API_LIMITS.MAX_PRICE_HISTORY_LIMIT) {
      return NextResponse.json(
        { error: `Limit cannot exceed ${API_LIMITS.MAX_PRICE_HISTORY_LIMIT}` },
        { status: 400 },
      );
    }
    limit = parsedLimit;
  }

  if (from && !validateDateFormat(from)) {
    return NextResponse.json(
      { error: "Invalid from date format. Use YYYY-MM-DD" },
      { status: 400 },
    );
  }

  if (to && !validateDateFormat(to)) {
    return NextResponse.json(
      { error: "Invalid to date format. Use YYYY-MM-DD" },
      { status: 400 },
    );
  }

  const prices = await findStockPrices(ticker, {
    from: from || undefined,
    to: to || undefined,
    limit,
  });

  // Reverse to get chronological order (fetched desc)
  prices.reverse();

  const response: ApiResponse<{ ticker: string; prices: StockPricePoint[] }> = {
    data: {
      ticker: ticker.toUpperCase(),
      prices: prices as unknown as StockPricePoint[],
    },
    meta: { count: prices.length },
  };
  return NextResponse.json(response);
});
