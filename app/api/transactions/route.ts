import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { withApiHandler } from '@/lib/api/with-api-handler';
import { validateTransactionRequest } from '@/lib/types/api';
import { findTransactions, createTransaction, deleteTransaction } from '@/lib/db/supabase';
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

  const { searchParams } = new URL(request.url);
  const ticker = searchParams.get('ticker') || undefined;

  const transactions = await findTransactions(user._id, ticker);

  // Map Supabase snake_case to camelCase for API response
  const mapped = transactions.map((t) => ({
    _id: t.id,
    userId: t.user_id,
    ticker: t.ticker,
    date: t.date,
    type: t.type,
    quantity: t.quantity,
    price: t.price,
    amount: t.amount,
    fees: t.fees,
    notes: t.notes,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
  }));

  const response: ApiResponse<TransactionResponse[]> = {
    data: mapped as unknown as TransactionResponse[],
    meta: { count: mapped.length },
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

  const body = await request.json();
  const validation = validateTransactionRequest(body);

  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error } satisfies ApiResponse<never>,
      { status: 400 }
    );
  }

  const { data } = validation;
  const transaction = await createTransaction(user._id, {
    ticker: data.ticker,
    date: new Date(data.date).toISOString(),
    type: data.type,
    quantity: data.quantity,
    price: data.price,
    amount: data.amount || data.quantity * data.price,
    fees: data.fees || 0,
    notes: data.notes,
  });

  const mapped = {
    _id: transaction.id,
    userId: transaction.user_id,
    ticker: transaction.ticker,
    date: transaction.date,
    type: transaction.type,
    quantity: transaction.quantity,
    price: transaction.price,
    amount: transaction.amount,
    fees: transaction.fees,
    notes: transaction.notes,
    createdAt: transaction.created_at,
    updatedAt: transaction.updated_at,
  };

  const response: ApiResponse<TransactionResponse> = {
    data: mapped as unknown as TransactionResponse,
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

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json(
      { error: 'Transaction ID is required' },
      { status: 400 }
    );
  }

  const deleted = await deleteTransaction(id, user._id);

  if (!deleted) {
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
