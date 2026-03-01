import { NextRequest, NextResponse } from 'next/server';
import {
  fetchAndStoreCurrentPrice,
  fetchAndStoreHistoricalPrices,
  fetchAllStockPrices,
} from '@/lib/services/price-fetcher';

/**
 * POST /api/prices/fetch
 * Manually trigger price fetch
 * Body: { ticker?: string, historical?: boolean, period?: string, all?: boolean }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ticker, historical, period = '1y', all } = body;

    if (all) {
      // Fetch all stocks
      const result = await fetchAllStockPrices();
      return NextResponse.json({
        message: 'Fetched prices for all stocks',
        ...result,
      });
    }

    if (!ticker) {
      return NextResponse.json(
        { error: 'Ticker parameter is required (or use all: true)' },
        { status: 400 }
      );
    }

    if (historical) {
      // Fetch historical prices
      const count = await fetchAndStoreHistoricalPrices(ticker, period);
      return NextResponse.json({
        message: `Fetched ${count} historical prices for ${ticker}`,
        ticker,
        count,
        period,
      });
    } else {
      // Fetch current price
      const success = await fetchAndStoreCurrentPrice(ticker);
      return NextResponse.json({
        message: success
          ? `Fetched current price for ${ticker}`
          : `Failed to fetch price for ${ticker}`,
        ticker,
        success,
      });
    }
  } catch (error: unknown) {
    console.error('Error in price fetch:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
