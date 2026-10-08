import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client for server-side usage.
 * Handles relational data: historical stock prices.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// --- Database Types ---

export interface DbStockPrice {
  id: string;
  ticker: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number | null;
  transactions_count: number | null;
  created_at: string;
}

/**
 * Supabase is retiring and is not configured in production. The server
 * client needs the URL and the service role key; without both, readers
 * return empty results and writers throw (callers log and skip).
 */
export function isSupabaseConfigured(): boolean {
  return !!SUPABASE_URL && !!SUPABASE_SERVICE_ROLE_KEY;
}

let warnedUnconfigured = false;

function getSupabaseServer() {
  if (!isSupabaseConfigured()) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.warn(
        "Supabase not configured (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY); stock price reads return empty and writes are skipped.",
      );
    }
    return null;
  }
  return createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

// --- StockPrice helpers ---

export async function findStockPrices(
  ticker: string,
  options?: { from?: string; to?: string; limit?: number },
): Promise<DbStockPrice[]> {
  const supabase = getSupabaseServer();
  if (!supabase) return [];
  let query = supabase
    .from("stock_prices")
    .select("*")
    .eq("ticker", ticker.toUpperCase())
    .order("date", { ascending: false });

  if (options?.from) {
    query = query.gte("date", options.from);
  }
  if (options?.to) {
    query = query.lte("date", options.to);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch stock prices: ${error.message}`);
  return (data || []) as DbStockPrice[];
}

export async function upsertStockPrice(
  ticker: string,
  date: string,
  price: {
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    vwap?: number;
  },
): Promise<void> {
  const supabase = getSupabaseServer();
  if (!supabase) {
    throw new Error(
      "Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  const { error } = await supabase.from("stock_prices").upsert(
    {
      ticker: ticker.toUpperCase(),
      date,
      open: price.open,
      high: price.high,
      low: price.low,
      close: price.close,
      volume: price.volume,
      vwap: price.vwap || null,
    },
    { onConflict: "ticker,date" },
  );
  if (error) throw new Error(`Failed to upsert stock price: ${error.message}`);
}
