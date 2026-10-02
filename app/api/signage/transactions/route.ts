import { NextRequest, NextResponse } from "next/server";
import { devicesDb, type CouchDevice } from "@/lib/db/couchdb";
import { findTransactions } from "@/lib/db/supabase";
import { legacyTransactions } from "@/data/legacy-transactions";

/**
 * GET /api/signage/transactions?deviceId=xxx
 * Fetch transactions for the user who owns the device.
 * Falls back to legacy data if no device is specified or no DB transactions exist.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const deviceId = searchParams.get("deviceId");

  try {
    let userId: string | null = null;

    // Look up device owner from CouchDB
    if (deviceId) {
      try {
        const db = await devicesDb();
        const device = (await db.get(deviceId)) as CouchDevice & {
          _id: string;
        };
        if (device?.userId && device.isPaired) {
          userId = device.userId;
        }
      } catch {
        // Device not found — fall through
      }
    }

    // Fetch transactions from Supabase if we have a userId
    if (userId) {
      const dbTransactions = await findTransactions(userId);

      if (dbTransactions.length > 0) {
        const transactions = dbTransactions.map((t) => ({
          id: t.id,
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
    }
  } catch {
    // DB not available — fall through to legacy data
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
