import {
  stocksDb,
  findBySelector,
  upsertBySelector,
  type CouchStock,
} from "../db/couchdb";
import { isSupabaseConfigured, upsertStockPrice } from "../db/supabase";
import { getHistoricalPrices, getStockQuote } from "../api/stocks";
import { PRICE_FETCH_CONFIG } from "../config/constants";

/**
 * Fetch and store historical prices for a stock
 */
export async function fetchAndStoreHistoricalPrices(
  ticker: string,
  period: "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" = "1y",
): Promise<number> {
  if (!isSupabaseConfigured()) {
    console.warn(`Supabase not configured; skipping price fetch for ${ticker}`);
    return 0;
  }
  console.log(`Fetching historical prices for ${ticker} (${period})...`);

  try {
    const historicalData = await getHistoricalPrices(ticker, period);

    if (!historicalData || historicalData.length === 0) {
      console.warn(`No historical data found for ${ticker}`);
      return 0;
    }

    let savedCount = 0;

    for (const priceData of historicalData) {
      try {
        const dateStr = new Date(priceData.date).toISOString().split("T")[0];
        await upsertStockPrice(ticker, dateStr, {
          open: priceData.open,
          high: priceData.high,
          low: priceData.low,
          close: priceData.close,
          volume: priceData.volume,
          vwap: priceData.vwap,
        });
        savedCount++;
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        console.error(
          "Error saving price for %s on %s:",
          ticker,
          priceData.date,
          errorMessage,
        );
      }
    }

    console.log(`Saved ${savedCount} price records for ${ticker}`);
    return savedCount;
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error("Error fetching prices for %s:", ticker, errorMessage);
    return 0;
  }
}

/**
 * Fetch and store current price for a stock
 */
export async function fetchAndStoreCurrentPrice(
  ticker: string,
): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    console.warn(`Supabase not configured; skipping price fetch for ${ticker}`);
    return false;
  }
  try {
    const quote = await getStockQuote(ticker);

    if (!quote) {
      console.warn(`No quote found for ${ticker}`);
      return false;
    }

    const today = new Date().toISOString().split("T")[0];

    await upsertStockPrice(ticker, today, {
      open: quote.open || quote.price,
      high: quote.high || quote.price,
      low: quote.low || quote.price,
      close: quote.price,
      volume: quote.volume,
      vwap: quote.vwap,
    });

    console.log(`Updated current price for ${ticker}: $${quote.price}`);
    return true;
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error(
      "Error fetching current price for %s:",
      ticker,
      errorMessage,
    );
    return false;
  }
}

/**
 * Fetch prices for all active stocks
 */
export async function fetchAllStockPrices(): Promise<{
  success: number;
  failed: number;
  skipped?: string;
}> {
  if (!isSupabaseConfigured()) {
    const skipped =
      "Supabase not configured (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY); skipping price fetch";
    console.warn(skipped);
    return { success: 0, failed: 0, skipped };
  }
  const db = await stocksDb();
  const stocks = await findBySelector<CouchStock>(db, {
    isActive: true,
    fetchEnabled: true,
  });

  console.log(`Starting price fetch for ${stocks.length} stocks...`);

  let success = 0;
  let failed = 0;

  for (const stock of stocks) {
    const result = await fetchAndStoreCurrentPrice(stock.ticker);
    if (result) {
      success++;
    } else {
      failed++;
    }

    // Rate limiting: wait between requests to avoid hitting API limits
    await new Promise((resolve) =>
      setTimeout(resolve, PRICE_FETCH_CONFIG.RATE_LIMIT_DELAY_MS),
    );
  }

  console.log(`Price fetch complete: ${success} succeeded, ${failed} failed`);

  return { success, failed };
}

/**
 * Initialize stock metadata from portfolio
 */
export async function initializeStocksFromPortfolio(
  tickers: string[],
): Promise<number> {
  const db = await stocksDb();
  let initialized = 0;

  for (const ticker of tickers) {
    try {
      const existing = await findBySelector<CouchStock>(db, {
        ticker: ticker.toUpperCase(),
      });

      if (existing.length === 0) {
        await upsertBySelector<CouchStock>(
          db,
          { ticker: ticker.toUpperCase() },
          {
            ticker: ticker.toUpperCase(),
            name: ticker,
            isActive: true,
            fetchEnabled: true,
            dataSource: "yahoo",
            currency: "USD",
          } as Partial<CouchStock>,
        );
        initialized++;
        console.log(`Initialized stock: ${ticker}`);
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`Error initializing ${ticker}:`, errorMessage);
    }
  }

  return initialized;
}

/**
 * Backfill historical data for all active stocks
 */
export async function backfillHistoricalData(
  period: "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "5y" = "1y",
): Promise<void> {
  if (!isSupabaseConfigured()) {
    console.warn("Supabase not configured; skipping historical backfill");
    return;
  }
  const db = await stocksDb();
  const stocks = await findBySelector<CouchStock>(db, {
    isActive: true,
    fetchEnabled: true,
  });

  console.log(
    `Backfilling ${period} historical data for ${stocks.length} stocks...`,
  );

  for (const stock of stocks) {
    await fetchAndStoreHistoricalPrices(stock.ticker, period);

    // Rate limiting: wait between stocks to avoid hitting API limits
    await new Promise((resolve) =>
      setTimeout(resolve, PRICE_FETCH_CONFIG.BACKFILL_RATE_LIMIT_DELAY_MS),
    );
  }

  console.log(`Backfill complete!`);
}
