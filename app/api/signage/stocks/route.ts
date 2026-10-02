import { NextRequest, NextResponse } from "next/server";
import { getMultipleQuotes } from "@/lib/api/stocks";

export async function GET(request: NextRequest) {
  try {
    const symbolsParam = request.nextUrl.searchParams.get("symbols");
    let symbols: string[];

    if (symbolsParam) {
      symbols = symbolsParam
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
    } else {
      const symbolsEnv = process.env.SIGNAGE_STOCK_SYMBOLS;
      symbols = symbolsEnv
        ? symbolsEnv.split(",").map((s) => s.trim().toUpperCase())
        : ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"];
    }

    const quotes = await getMultipleQuotes(symbols);

    const stocks = symbols.map((symbol) => quotes[symbol]).filter(Boolean);

    return NextResponse.json({ stocks });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch stocks";
    console.error("Signage stocks error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
