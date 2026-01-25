import connectDB from '../db/mongodb';
import StockPrice from '../db/models/StockPrice';
import Stock from '../db/models/Stock';
import { getHistoricalPrices, getStockQuote } from '../api/stocks';

/**
 * Fetch and store historical prices for a stock
 */
export async function fetchAndStoreHistoricalPrices(
  ticker: string,
  period: '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y' = '1y'
): Promise<number> {
  await connectDB();

  console.log(`📊 Fetching historical prices for ${ticker} (${period})...`);

  try {
    const historicalData = await getHistoricalPrices(ticker, period);

    if (!historicalData || historicalData.length === 0) {
      console.warn(`⚠️  No historical data found for ${ticker}`);
      return 0;
    }

    let savedCount = 0;

    for (const priceData of historicalData) {
      try {
        await StockPrice.findOneAndUpdate(
          {
            ticker: ticker.toUpperCase(),
            date: new Date(priceData.date),
          },
          {
            ticker: ticker.toUpperCase(),
            date: new Date(priceData.date),
            open: priceData.open,
            high: priceData.high,
            low: priceData.low,
            close: priceData.close,
            volume: priceData.volume,
            vwap: priceData.vwap,
            timestamp: new Date(),
          },
          {
            upsert: true,
            new: true,
          }
        );
        savedCount++;
      } catch (error: any) {
        // Skip duplicate key errors (E11000)
        if (error.code !== 11000) {
          console.error(`Error saving price for ${ticker} on ${priceData.date}:`, error.message);
        }
      }
    }

    console.log(`✅ Saved ${savedCount} price records for ${ticker}`);
    return savedCount;
  } catch (error: any) {
    console.error(`❌ Error fetching prices for ${ticker}:`, error.message);
    return 0;
  }
}

/**
 * Fetch and store current price for a stock
 */
export async function fetchAndStoreCurrentPrice(ticker: string): Promise<boolean> {
  await connectDB();

  try {
    const quote = await getStockQuote(ticker);

    if (!quote) {
      console.warn(`⚠️  No quote found for ${ticker}`);
      return false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    await StockPrice.findOneAndUpdate(
      {
        ticker: ticker.toUpperCase(),
        date: today,
      },
      {
        ticker: ticker.toUpperCase(),
        date: today,
        open: quote.open || quote.price,
        high: quote.high || quote.price,
        low: quote.low || quote.price,
        close: quote.price,
        volume: quote.volume,
        vwap: quote.vwap,
        timestamp: new Date(),
      },
      {
        upsert: true,
        new: true,
      }
    );

    console.log(`✅ Updated current price for ${ticker}: $${quote.price}`);
    return true;
  } catch (error: any) {
    console.error(`❌ Error fetching current price for ${ticker}:`, error.message);
    return false;
  }
}

/**
 * Fetch prices for all active stocks
 */
export async function fetchAllStockPrices(): Promise<{ success: number; failed: number }> {
  await connectDB();

  const stocks = await Stock.find({ isActive: true, fetchEnabled: true });

  console.log(`\n🚀 Starting price fetch for ${stocks.length} stocks...`);

  let success = 0;
  let failed = 0;

  for (const stock of stocks) {
    const result = await fetchAndStoreCurrentPrice(stock.ticker);
    if (result) {
      success++;
    } else {
      failed++;
    }

    // Rate limiting: wait 200ms between requests
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  console.log(`\n📊 Price fetch complete: ${success} succeeded, ${failed} failed\n`);

  return { success, failed };
}

/**
 * Initialize stock metadata from portfolio
 */
export async function initializeStocksFromPortfolio(tickers: string[]): Promise<number> {
  await connectDB();

  let initialized = 0;

  for (const ticker of tickers) {
    try {
      const existing = await Stock.findOne({ ticker: ticker.toUpperCase() });

      if (!existing) {
        await Stock.create({
          ticker: ticker.toUpperCase(),
          name: ticker, // Will be updated when we fetch profile
          isActive: true,
          fetchEnabled: true,
          dataSource: 'yahoo',
        });
        initialized++;
        console.log(`✅ Initialized stock: ${ticker}`);
      }
    } catch (error: any) {
      console.error(`Error initializing ${ticker}:`, error.message);
    }
  }

  return initialized;
}

/**
 * Backfill historical data for all active stocks
 */
export async function backfillHistoricalData(
  period: '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y' = '1y'
): Promise<void> {
  await connectDB();

  const stocks = await Stock.find({ isActive: true, fetchEnabled: true });

  console.log(`\n🔄 Backfilling ${period} historical data for ${stocks.length} stocks...`);

  for (const stock of stocks) {
    await fetchAndStoreHistoricalPrices(stock.ticker, period);

    // Rate limiting: wait 1 second between stocks
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  console.log(`\n✅ Backfill complete!\n`);
}
