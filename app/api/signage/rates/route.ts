import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { logger } from "@/lib/utils/logger";

export interface ExchangeRate {
  pair: string;
  label: string;
  /** The ECB lets anyone show its rates if it is named. Yahoo doesn't. */
  source: "ecb" | "yahoo";
  rate: number;
  change?: number;
  changePercent?: number;
}

// The European Central Bank's rates, from frankfurter.dev (free, no key)
async function fetchCurrencyRates(): Promise<ExchangeRate[]> {
  const rates: ExchangeRate[] = [];

  try {
    // Fetch SGD and CNY to USD rates
    const res = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=USD&symbols=SGD,CNY",
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 300 },
      },
    );

    if (res.ok) {
      const data = await res.json();
      if (data.rates?.SGD) {
        rates.push({
          pair: "SGD/USD",
          label: "SGD/USD",
          source: "ecb",
          rate: 1 / data.rates.SGD,
        });
      }
      if (data.rates?.CNY) {
        rates.push({
          pair: "CNY/USD",
          label: "CNY/USD",
          source: "ecb",
          rate: 1 / data.rates.CNY,
        });
      }
    }
  } catch (err) {
    logger.error("Could not read currency rates", err);
  }

  return rates;
}

// Fetch ZIG/USD using Yahoo Finance (ZWL is official, ZIG is newer gold-backed)
async function fetchZigRate(): Promise<ExchangeRate | null> {
  try {
    // Try Yahoo Finance for ZWL=X
    const res = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/ZWD=X?interval=1d&range=2d",
      {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
        next: { revalidate: 300 },
      },
    );

    if (res.ok) {
      const data = await res.json();
      const result = data.chart?.result?.[0];
      const closes = result?.indicators?.quote?.[0]?.close;
      if (closes && closes.length > 0) {
        const current = closes[closes.length - 1];
        const previous =
          closes.length > 1 ? closes[closes.length - 2] : current;
        return {
          pair: "ZIG/USD",
          label: "ZIG/USD",
          source: "yahoo",
          rate: current ? 1 / current : 0,
          change: current && previous ? 1 / current - 1 / previous : undefined,
          changePercent:
            current && previous
              ? ((1 / current - 1 / previous) / (1 / previous)) * 100
              : undefined,
        };
      }
    }
  } catch (err) {
    logger.error("Could not read the ZiG rate", err);
  }

  return null;
}

// Fetch gold and silver prices from Yahoo Finance
async function fetchCommodityPrices(): Promise<ExchangeRate[]> {
  const rates: ExchangeRate[] = [];
  const symbols = [
    { symbol: "GC=F", pair: "XAU/USD", label: "Gold" },
    { symbol: "SI=F", pair: "XAG/USD", label: "Silver" },
  ];

  for (const { symbol, pair, label } of symbols) {
    try {
      const res = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=2d`,
        {
          headers: { "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(SIGNAGE_CONFIG.SOURCE_TIMEOUT_MS),
          next: { revalidate: 300 },
        },
      );

      if (res.ok) {
        const data = await res.json();
        const result = data.chart?.result?.[0];
        const closes = result?.indicators?.quote?.[0]?.close;
        if (closes && closes.length > 0) {
          const current = closes[closes.length - 1];
          const previous =
            closes.length > 1 ? closes[closes.length - 2] : current;
          rates.push({
            pair,
            label,
            source: "yahoo",
            rate: current || 0,
            change: current && previous ? current - previous : undefined,
            changePercent:
              current && previous
                ? ((current - previous) / previous) * 100
                : undefined,
          });
        }
      }
    } catch (err) {
      logger.error(`Could not read the price of ${label}`, err);
    }
  }

  return rates;
}

export const GET = withApiHandler(async () => {
  const [currencies, zig, commodities] = await Promise.all([
    fetchCurrencyRates(),
    fetchZigRate(),
    fetchCommodityPrices(),
  ]);
  return NextResponse.json({
    rates: [...currencies, ...(zig ? [zig] : []), ...commodities],
  });
});
