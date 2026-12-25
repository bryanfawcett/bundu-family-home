/**
 * Share prices from Yahoo Finance. Free, needs no key, and about a minute late.
 */

import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import type { FoundShare, StockQuote } from "@/lib/signage/shares";

const YAHOO = "https://query1.finance.yahoo.com";
// Yahoo answers 429 to a request without a User-Agent it accepts.
const YAHOO_HEADERS = { "User-Agent": "Mozilla/5.0" };

/** Some exchanges give their prices in cents or pence. */
const HUNDREDTHS: Record<string, string> = {
  GBp: "GBP",
  ZAc: "ZAR",
  ILA: "ILS",
  USX: "USD",
};

async function askYahoo(path: string, revalidate: number) {
  const response = await fetch(`${YAHOO}/${path}`, {
    headers: YAHOO_HEADERS,
    signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
    next: { revalidate },
  });
  if (!response.ok) throw new Error(`Yahoo returned ${response.status}`);
  return response.json();
}

async function getQuote(symbol: string): Promise<StockQuote | null> {
  try {
    const { chart } = await askYahoo(
      `v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`,
      60,
    );
    // Its candles are missing before an exchange opens, but this never is.
    const {
      currency,
      regularMarketPrice: price,
      chartPreviousClose: before,
      longName,
      shortName,
    } = chart.result[0].meta;
    if (typeof price !== "number" || !currency) throw new Error("No price");
    const whole = HUNDREDTHS[currency];
    return {
      symbol,
      name: longName || shortName || symbol,
      price: whole ? price / 100 : price,
      currency: whole ?? currency,
      changePercent: before ? ((price - before) / before) * 100 : null,
    };
  } catch (error) {
    console.error("Error fetching %s from Yahoo:", symbol, error);
    return null;
  }
}

/** Today's prices, without the shares that have none right now. */
export async function getQuotes(
  symbols: readonly string[],
): Promise<StockQuote[]> {
  const quotes = await Promise.all(symbols.map(getQuote));
  return quotes.filter((quote) => quote !== null);
}

/** Shares and funds by company name or symbol, best match first. */
export async function findShares(words: string): Promise<FoundShare[]> {
  const { quotes } = await askYahoo(
    `v1/finance/search?q=${encodeURIComponent(words)}&quotesCount=10&newsCount=0`,
    60 * 60,
  );
  return (quotes as Record<string, string | undefined>[])
    .filter(({ quoteType }) => quoteType === "EQUITY" || quoteType === "ETF")
    .map(({ symbol = "", longname, shortname, exchDisp }) => ({
      symbol,
      name: longname || shortname || symbol,
      exchange: exchDisp ?? "",
    }));
}
