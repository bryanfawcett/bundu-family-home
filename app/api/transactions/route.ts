import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Transaction from '@/lib/db/models/Transaction';

/**
 * GET /api/transactions?ticker=AAPL
 * Fetch all transactions
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const ticker = searchParams.get('ticker');

    const query = ticker ? { ticker: ticker.toUpperCase() } : {};

    const transactions = await Transaction.find(query)
      .sort({ date: -1 })
      .lean();

    return NextResponse.json({
      count: transactions.length,
      transactions,
    });
  } catch (error: any) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/transactions
 * Create a new transaction
 */
export async function POST(request: NextRequest) {
  try {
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
  } catch (error: any) {
    console.error('Error creating transaction:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/transactions?id=xxx
 * Delete a transaction
 */
export async function DELETE(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Transaction ID is required' },
        { status: 400 }
      );
    }

    const result = await Transaction.findByIdAndDelete(id);

    if (!result) {
      return NextResponse.json(
        { error: 'Transaction not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Transaction deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting transaction:', error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
