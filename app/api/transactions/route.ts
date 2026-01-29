import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Transaction from '@/lib/db/models/Transaction';
import { getCurrentUser } from '@/lib/auth/get-user';

/**
 * GET /api/transactions?ticker=AAPL
 * Fetch all transactions for the current user
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get('ticker');

    const query: Record<string, unknown> = { userId: user._id };
    if (ticker) {
      query.ticker = ticker.toUpperCase();
    }

    const transactions = await Transaction.find(query)
      .sort({ date: -1 })
      .lean();

    return NextResponse.json({
      count: transactions.length,
      transactions,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching transactions:', error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/transactions
 * Create a new transaction for the current user
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { ticker, date, type, quantity, price, amount, fees, notes } = body;

    if (!ticker || !date || !type || quantity === undefined || price === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: ticker, date, type, quantity, price' },
        { status: 400 }
      );
    }

    const transaction = await Transaction.create({
      userId: user._id,
      ticker: ticker.toUpperCase(),
      date: new Date(date),
      type,
      quantity,
      price,
      amount: amount || quantity * price,
      fees: fees || 0,
      notes,
    });

    return NextResponse.json({
      message: 'Transaction created successfully',
      transaction,
    }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating transaction:', error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/transactions?id=xxx
 * Delete a transaction (only if owned by current user)
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Transaction ID is required' },
        { status: 400 }
      );
    }

    // Only delete if transaction belongs to current user
    const result = await Transaction.findOneAndDelete({
      _id: id,
      userId: user._id,
    });

    if (!result) {
      return NextResponse.json(
        { error: 'Transaction not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Transaction deleted successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error deleting transaction:', error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
