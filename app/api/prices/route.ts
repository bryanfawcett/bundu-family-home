import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import StockPrice from '@/lib/db/models/StockPrice';

/**
 * GET /api/prices?ticker=AAPL&from=2024-01-01&to=2024-12-31
 * Fetch historical prices for a ticker from MongoDB
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get('ticker');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const limit = parseInt(searchParams.get('limit') || '365');

    if (!ticker) {
      return NextResponse.json(
        { error: 'Ticker parameter is required' },
        { status: 400 }
      );
    }

    // Build query
    const query: any = { ticker: ticker.toUpperCase() };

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
  } catch (error: any) {
    console.error('Error fetching prices:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
