import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import StockPrice from '@/lib/db/models/StockPrice';
import { API_LIMITS } from '@/lib/config/constants';

/**
 * GET /api/prices?ticker=AAPL&from=2024-01-01&to=2024-12-31&limit=365
 * Fetch historical prices for a ticker from MongoDB
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get('ticker');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const limitParam = searchParams.get('limit');

    // Validation
    if (!ticker) {
      return NextResponse.json(
        { error: 'Ticker parameter is required' },
        { status: 400 }
      );
    }

    if (!/^[A-Z]{1,5}$/.test(ticker.toUpperCase())) {
      return NextResponse.json(
        { error: 'Invalid ticker symbol format' },
        { status: 400 }
      );
    }

    // Parse and validate limit
    let limit: number = API_LIMITS.DEFAULT_PRICE_HISTORY_LIMIT;
    if (limitParam) {
      const parsedLimit = parseInt(limitParam, 10);
      if (isNaN(parsedLimit) || parsedLimit < 1) {
        return NextResponse.json(
          { error: 'Limit must be a positive integer' },
          { status: 400 }
        );
      }
      if (parsedLimit > API_LIMITS.MAX_PRICE_HISTORY_LIMIT) {
        return NextResponse.json(
          { error: `Limit cannot exceed ${API_LIMITS.MAX_PRICE_HISTORY_LIMIT}` },
          { status: 400 }
        );
      }
      limit = parsedLimit;
    }

    // Validate date formats if provided
    if (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      return NextResponse.json(
        { error: 'Invalid from date format. Use YYYY-MM-DD' },
        { status: 400 }
      );
    }

    if (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return NextResponse.json(
        { error: 'Invalid to date format. Use YYYY-MM-DD' },
        { status: 400 }
      );
    }

    // Build query
    interface PriceQuery {
      ticker: string;
      date?: {
        $gte?: Date;
        $lte?: Date;
      };
    }

    const query: PriceQuery = { ticker: ticker.toUpperCase() };

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }

    const prices = await StockPrice.find(query)
      .sort({ date: -1 })
      .limit(limit)
      .lean();

    // Reverse to get chronological order
    prices.reverse();

    return NextResponse.json({
      ticker: ticker.toUpperCase(),
      count: prices.length,
      prices,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    console.error('Error fetching prices:', errorMessage);
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
