import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Transaction from '@/lib/db/models/Transaction';
import { getCurrentUser } from '@/lib/auth/get-user';
import { withApiHandler } from '@/lib/api/with-api-handler';
import { validateTransactionRequest } from '@/lib/types/api';
import type { ApiResponse, TransactionResponse } from '@/lib/types/api';

/**
 * GET /api/transactions?ticker=AAPL
 * Fetch all transactions for the current user
 */
export const GET = withApiHandler(async (request: NextRequest) => {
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

  const response: ApiResponse<TransactionResponse[]> = {
    data: transactions as unknown as TransactionResponse[],
    meta: { count: transactions.length },
  };
  return NextResponse.json(response);
});

/**
 * POST /api/transactions
 * Create a new transaction for the current user
 */
export const POST = withApiHandler(async (request: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  await connectDB();

  const body = await request.json();
  const validation = validateTransactionRequest(body);

  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error } satisfies ApiResponse<never>,
      { status: 400 }
    );
  }

  const { data } = validation;
  const transaction = await Transaction.create({
    userId: user._id,
    ticker: data.ticker,
    date: new Date(data.date),
    type: data.type,
    quantity: data.quantity,
    price: data.price,
    amount: data.amount || data.quantity * data.price,
    fees: data.fees || 0,
    notes: data.notes,
  });

  const response: ApiResponse<TransactionResponse> = {
    data: transaction as unknown as TransactionResponse,
    message: 'Transaction created successfully',
  };
  return NextResponse.json(response, { status: 201 });
});

/**
 * DELETE /api/transactions?id=xxx
 * Delete a transaction (only if owned by current user)
 */
export const DELETE = withApiHandler(async (request: NextRequest) => {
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

  const response: ApiResponse<null> = {
    message: 'Transaction deleted successfully',
  };
  return NextResponse.json(response);
});
