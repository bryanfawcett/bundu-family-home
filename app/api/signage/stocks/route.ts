import { NextResponse } from "next/server";
import { getMultipleQuotes } from "@/lib/api/stocks";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";

const readSymbols = (list: string | null | undefined) =>
  (list ?? "")
    .split(",")
    .map((symbol) => symbol.trim().toUpperCase())
    .filter(Boolean);

/** GET /api/signage/stocks?symbols=AAPL,MSFT: today's price of each share. */
export const GET = withApiHandler(async (request) => {
  const asked = readSymbols(request.nextUrl.searchParams.get("symbols"));
  const usual = readSymbols(process.env.SIGNAGE_STOCK_SYMBOLS);
  const symbols: readonly string[] =
    [asked, usual].find(({ length }) => length > 0) ??
    SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS;
  if (symbols.length > SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS) {
    return NextResponse.json(
      { error: `Ask for ${SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS} shares at most` },
      { status: 400 },
    );
  }

  const quotes = await getMultipleQuotes(symbols);
  return NextResponse.json({
    stocks: symbols.map((symbol) => quotes[symbol]).filter(Boolean),
  });
});
