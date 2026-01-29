import { NextRequest, NextResponse } from 'next/server';
import { legacyTransactions } from '@/data/legacy-transactions';

/**
 * GET /api/signage/transactions?deviceId=xxx
 * Fetch transactions for the user who owns the device.
 * Falls back to legacy data if no device is specified or no DB transactions exist.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const deviceId = searchParams.get('deviceId');

  // Try MongoDB if available
  try {
    const connectDB = (await import('@/lib/db/mongodb')).default;
    const Transaction = (await import('@/lib/db/models/Transaction')).default;
    const Device = (await import('@/lib/db/models/Device')).default;
    await connectDB();

    // If deviceId provided, get the user who owns this device
    let userId = null;
    if (deviceId) {
      const device = await Device.findById(deviceId).lean();
      if (device?.userId && device.isPaired) {
        userId = device.userId;
      }
    }

    // Fetch transactions for this user (or all if no user - legacy mode)
    const query = userId ? { userId } : {};
    const dbTransactions = await Transaction.find(query).sort({ date: -1 }).lean();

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
