/**
 * Share prices from Yahoo Finance. Free, needs no key, and about a minute late.
 */

import { SIGNAGE_CONFIG } from "@/lib/config/constants";

// Ticker symbols are interpolated into upstream URL paths and query strings, so
// accept only the characters real symbols use (letters, digits, . - ^ =) and
// percent-encode them. Anything else is rejected before a request is built.
const SYMBOL_PATTERN = /^[A-Za-z0-9.^=-]{1,20}$/;

function isValidSymbol(symbol: string): boolean {
  return SYMBOL_PATTERN.test(symbol);
}

export interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
  high?: number;
  low?: number;
  open?: number;
}

// Yahoo answers 429 to a request without a User-Agent it accepts.
const YAHOO_HEADERS = { "User-Agent": "Mozilla/5.0" };

async function fetchYahooFinance(symbol: string): Promise<StockQuote | null> {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1m&indicators=quote&includeTimestamps=true`,
      {
        headers: YAHOO_HEADERS,
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 60 },
      }, // Cache for 1 minute
    );

    if (!response.ok) throw new Error("Failed to fetch stock data");

    const data = await response.json();
    const result = data.chart.result[0];
    const meta = result.meta;
    const quote = result.indicators.quote[0];

    const latestIndex = quote.close.length - 1;
    const currentPrice = quote.close[latestIndex];
    const previousClose = meta.chartPreviousClose;

    return {
      symbol: symbol,
      price: currentPrice,
      change: currentPrice - previousClose,
      changePercent: ((currentPrice - previousClose) / previousClose) * 100,
      volume: quote.volume[latestIndex],
      timestamp: new Date(result.timestamp[latestIndex] * 1000).toISOString(),
      high: quote.high[latestIndex],
      low: quote.low[latestIndex],
      open: quote.open[latestIndex],
    };
  } catch (error) {
    console.error("Error fetching %s from Yahoo:", symbol, error);
    return null;
  }
}

async function getStockQuote(symbol: string): Promise<StockQuote | null> {
  return isValidSymbol(symbol) ? fetchYahooFinance(symbol) : null;
}

export async function getMultipleQuotes(
  symbols: readonly string[],
): Promise<Record<string, StockQuote>> {
  const quotes = await Promise.allSettled(
    symbols.map((symbol) => getStockQuote(symbol)),
  );

  const result: Record<string, StockQuote> = {};
  quotes.forEach((quote, index) => {
    if (quote.status === "fulfilled" && quote.value) {
      result[symbols[index]] = quote.value;
    }
  });

  return result;
}
