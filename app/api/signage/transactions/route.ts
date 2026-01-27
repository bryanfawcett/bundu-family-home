import { NextResponse } from 'next/server';
import { legacyTransactions } from '@/data/legacy-transactions';

/**
 * GET /api/signage/transactions
 * Try MongoDB first (production), fall back to static legacy data (local dev).
 */
export async function GET() {
  // Try MongoDB if available
  try {
    const connectDB = (await import('@/lib/db/mongodb')).default;
    const Transaction = (await import('@/lib/db/models/Transaction')).default;
    await connectDB();
    const dbTransactions = await Transaction.find({}).sort({ date: -1 }).lean();
    if (dbTransactions.length > 0) {
      const transactions = dbTransactions.map((t: any) => ({
        id: t._id.toString(),
        date: t.date,
        ticker: t.ticker,
        type: t.type,
        quantity: t.quantity,
        price: t.price,
        amount: t.amount,
        fees: t.fees,
        notes: t.notes,
      }));
      return NextResponse.json({ count: transactions.length, transactions });
    }
  } catch {
    // MongoDB not available — fall through to legacy data
  }

  // Fallback: static legacy data
  const transactions = legacyTransactions.map((t, i) => ({
    id: `legacy_${i}`,
    ...t,
  }));

  return NextResponse.json({
    count: transactions.length,
    transactions,
  });
}
