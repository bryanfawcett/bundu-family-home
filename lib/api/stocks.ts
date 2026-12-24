/**
 * Stock API Integration
 *
 * Data Source: Yahoo Finance (free, no API key required)
 *
 * Note: Polygon.io integration is disabled. Yahoo Finance provides real-time quotes
 * with ~1 minute delay, which is sufficient for portfolio tracking purposes.
 *
 * To enable Polygon.io (optional):
 * 1. Set USE_POLYGON = !!POLYGON_API_KEY
 * 2. Add NEXT_PUBLIC_POLYGON_API_KEY to .env.local
 * 3. Benefits: VWAP data, better accuracy, technical indicators
 */

import { SIGNAGE_CONFIG } from "@/lib/config/constants";

const POLYGON_API_KEY = process.env.NEXT_PUBLIC_POLYGON_API_KEY || "";
const USE_POLYGON = false; // Disabled - using Yahoo Finance for all data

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
  // Enhanced Polygon.io fields
  vwap?: number; // Volume Weighted Average Price
  high?: number;
  low?: number;
  open?: number;
}

export interface HistoricalPrice {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap?: number;
}

export interface StockProfile {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  type: string;
  description?: string;
  sector?: string;
  marketCap?: number;
}

export interface TechnicalIndicators {
  sma20: number;
  sma50: number;
  sma200: number;
  rsi?: number;
  macd?: number;
  signal?: string; // 'BUY' | 'SELL' | 'HOLD'
  strength?: number; // 0-100
}

// Polygon.io API - Premium stock data
async function fetchPolygonQuote(symbol: string): Promise<StockQuote | null> {
  if (!USE_POLYGON) return null;

  try {
    // Get previous close for comparison
    const prevResponse = await fetch(
      `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(symbol)}/prev?adjusted=true&apiKey=${POLYGON_API_KEY}`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 60 },
      },
    );

    if (!prevResponse.ok) throw new Error("Failed to fetch previous close");
    const prevData = await prevResponse.json();
    const prevClose = prevData.results?.[0]?.c || 0;

    // Get current snapshot
    const response = await fetch(
      `https://api.polygon.io/v2/snapshot/locale/us/markets/stocks/tickers/${encodeURIComponent(symbol)}?apiKey=${POLYGON_API_KEY}`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 60 },
      },
    );

    if (!response.ok) throw new Error("Failed to fetch stock data");

    const data = await response.json();
    const ticker = data.ticker;

    if (!ticker) return null;

    const currentPrice = ticker.day?.c || ticker.prevDay?.c || 0;
    const change = currentPrice - prevClose;

    return {
      symbol: symbol,
      price: currentPrice,
      change: change,
      changePercent: prevClose > 0 ? (change / prevClose) * 100 : 0,
      volume: ticker.day?.v || 0,
      timestamp: new Date(ticker.updated || Date.now()).toISOString(),
      vwap: ticker.day?.vw,
      high: ticker.day?.h,
      low: ticker.day?.l,
      open: ticker.day?.o,
    };
  } catch (error) {
    console.error("Error fetching %s from Polygon:", symbol, error);
    return null;
  }
}

// Yahoo answers 429 to a request without a User-Agent it accepts.
const YAHOO_HEADERS = { "User-Agent": "Mozilla/5.0" };

// Yahoo Finance fallback - Free stock API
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

export async function getStockQuote(
  symbol: string,
): Promise<StockQuote | null> {
  if (!isValidSymbol(symbol)) return null;
  // Try Polygon.io first if API key is available
  if (USE_POLYGON) {
    const polygonQuote = await fetchPolygonQuote(symbol);
    if (polygonQuote) return polygonQuote;
  }

  // Fallback to Yahoo Finance
  return fetchYahooFinance(symbol);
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

async function fetchPolygonHistorical(
  symbol: string,
  period: "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" = "1y",
): Promise<HistoricalPrice[]> {
  if (!USE_POLYGON) return [];

  try {
    // Calculate date range
    const to = new Date();
    const from = new Date();

    switch (period) {
      case "1d":
        from.setDate(from.getDate() - 1);
        break;
      case "5d":
        from.setDate(from.getDate() - 5);
        break;
      case "1mo":
        from.setMonth(from.getMonth() - 1);
        break;
      case "3mo":
        from.setMonth(from.getMonth() - 3);
        break;
      case "6mo":
        from.setMonth(from.getMonth() - 6);
        break;
      case "1y":
        from.setFullYear(from.getFullYear() - 1);
        break;
      case "5y":
        from.setFullYear(from.getFullYear() - 5);
        break;
    }

    const fromStr = from.toISOString().split("T")[0];
    const toStr = to.toISOString().split("T")[0];

    const response = await fetch(
      `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(symbol)}/range/1/day/${fromStr}/${toStr}?adjusted=true&sort=asc&apiKey=${POLYGON_API_KEY}`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 3600 },
      },
    );

    if (!response.ok) throw new Error("Failed to fetch historical data");

    const data = await response.json();

    if (!data.results) return [];

    return data.results.map((bar: Record<string, number>) => ({
      date: new Date(bar.t).toISOString().split("T")[0],
      open: bar.o,
      high: bar.h,
      low: bar.l,
      close: bar.c,
      volume: bar.v,
      vwap: bar.vw,
    }));
  } catch (error) {
    console.error(
      "Error fetching historical data from Polygon for %s:",
      symbol,
      error,
    );
    return [];
  }
}

async function fetchYahooHistorical(
  symbol: string,
  period: "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" = "1y",
): Promise<HistoricalPrice[]> {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${period}&interval=1d&indicators=quote`,
      {
        headers: YAHOO_HEADERS,
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 3600 },
      }, // Cache for 1 hour
    );

    if (!response.ok) throw new Error("Failed to fetch historical data");

    const data = await response.json();
    const result = data.chart.result[0];
    const timestamps = result.timestamp;
    const quote = result.indicators.quote[0];

    return timestamps
      .map((timestamp: number, index: number) => ({
        date: new Date(timestamp * 1000).toISOString().split("T")[0],
        open: quote.open[index] || 0,
        high: quote.high[index] || 0,
        low: quote.low[index] || 0,
        close: quote.close[index] || 0,
        volume: quote.volume[index] || 0,
      }))
      .filter((item: HistoricalPrice) => item.close > 0);
  } catch (error) {
    console.error(
      "Error fetching historical data from Yahoo for %s:",
      symbol,
      error,
    );
    return [];
  }
}

export async function getHistoricalPrices(
  symbol: string,
  period: "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" = "1y",
): Promise<HistoricalPrice[]> {
  if (!isValidSymbol(symbol)) return [];
  // Try Polygon.io first if API key is available
  if (USE_POLYGON) {
    const polygonData = await fetchPolygonHistorical(symbol, period);
    if (polygonData.length > 0) return polygonData;
  }

  // Fallback to Yahoo Finance
  return fetchYahooHistorical(symbol, period);
}

async function fetchPolygonProfile(
  symbol: string,
): Promise<StockProfile | null> {
  if (!USE_POLYGON) return null;

  try {
    const response = await fetch(
      `https://api.polygon.io/v3/reference/tickers/${encodeURIComponent(symbol)}?apiKey=${POLYGON_API_KEY}`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 86400 },
      },
    );

    if (!response.ok) throw new Error("Failed to fetch stock profile");

    const data = await response.json();
    const result = data.results;

    if (!result) return null;

    return {
      symbol: result.ticker,
      name: result.name,
      exchange: result.primary_exchange || result.exchange || "Unknown",
      currency: result.currency_name || "USD",
      type: result.type || "EQUITY",
      description: result.description,
      sector: result.sic_description,
      marketCap: result.market_cap,
    };
  } catch (error) {
    console.error("Error fetching profile from Polygon for %s:", symbol, error);
    return null;
  }
}

async function fetchYahooProfile(symbol: string): Promise<StockProfile | null> {
  try {
    const response = await fetch(
      `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&quotesCount=1&newsCount=0`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 86400 },
      }, // Cache for 24 hours
    );

    if (!response.ok) throw new Error("Failed to fetch stock profile");

    const data = await response.json();
    const quote = data.quotes[0];

    if (!quote) return null;

    return {
      symbol: quote.symbol,
      name: quote.shortname || quote.longname || symbol,
      exchange: quote.exchange || "Unknown",
      currency: quote.currency || "USD",
      type: quote.quoteType || "EQUITY",
    };
  } catch (error) {
    console.error("Error fetching profile from Yahoo for %s:", symbol, error);
    return null;
  }
}

export async function getStockProfile(
  symbol: string,
): Promise<StockProfile | null> {
  if (!isValidSymbol(symbol)) return null;
  // Try Polygon.io first if API key is available
  if (USE_POLYGON) {
    const polygonProfile = await fetchPolygonProfile(symbol);
    if (polygonProfile) return polygonProfile;
  }

  // Fallback to Yahoo Finance
  return fetchYahooProfile(symbol);
}

// Calculate technical indicators from historical data
export function calculateTechnicalIndicators(
  historicalPrices: HistoricalPrice[],
): TechnicalIndicators | null {
  if (historicalPrices.length < 200) return null;

  const prices = historicalPrices.map((p) => p.close);
  const currentPrice = prices[prices.length - 1];

  // Calculate Simple Moving Averages
  const sma20 = prices.slice(-20).reduce((sum, p) => sum + p, 0) / 20;
  const sma50 = prices.slice(-50).reduce((sum, p) => sum + p, 0) / 50;
  const sma200 = prices.slice(-200).reduce((sum, p) => sum + p, 0) / 200;

  // Calculate RSI (14-period)
  let rsi: number | undefined;
  if (prices.length >= 15) {
    const changes = prices
      .slice(-15)
      .map((p, i, arr) => (i === 0 ? 0 : p - arr[i - 1]));
    const gains =
      changes.filter((c) => c > 0).reduce((sum, c) => sum + c, 0) / 14;
    const losses =
      Math.abs(changes.filter((c) => c < 0).reduce((sum, c) => sum + c, 0)) /
      14;
    rsi = losses === 0 ? 100 : 100 - 100 / (1 + gains / losses);
  }

  // Determine signal
  let signal: "BUY" | "SELL" | "HOLD" = "HOLD";
  let strength = 50;

  // Bullish signals
  if (currentPrice > sma20 && sma20 > sma50 && sma50 > sma200) {
    signal = "BUY";
    strength = 80;
  } else if (currentPrice > sma50 && sma50 > sma200) {
    signal = "BUY";
    strength = 65;
  }
  // Bearish signals
  else if (currentPrice < sma20 && sma20 < sma50 && sma50 < sma200) {
    signal = "SELL";
    strength = 80;
  } else if (currentPrice < sma50 && sma50 < sma200) {
    signal = "SELL";
    strength = 65;
  }

  // RSI adjustments
  if (rsi && rsi < 30) {
    signal = "BUY";
    strength = Math.max(strength, 70);
  } else if (rsi && rsi > 70) {
    signal = "SELL";
    strength = Math.max(strength, 70);
  }

  return { sma20, sma50, sma200, rsi, signal, strength };
}
