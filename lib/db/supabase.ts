import { createClient } from '@supabase/supabase-js';

/**
 * Supabase client for server-side usage.
 * Handles relational data requiring strict consistency: users, transactions, stock prices.
 *
 * Uses service role key server-side for full access.
 * Client-side should use the anon key with RLS policies (future).
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// --- Database Types ---

export interface DbUser {
  id: string;
  stytch_user_id: string;
  email: string;
  name: string | null;
  phone: string | null;
  avatar_url: string | null;
  subscription_tier: 'free' | 'pro' | 'family';
  subscription_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbTransaction {
  id: string;
  user_id: string;
  ticker: string;
  date: string;
  type: 'BUY' | 'SELL' | 'DIV' | 'SPLIT';
  quantity: number;
  price: number;
  amount: number;
  fees: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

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
 * Server-side Supabase client with service role key (bypasses RLS).
 * Use for API routes and server-side operations.
 */
export function getSupabaseServer() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

/**
 * Client-side Supabase client with anon key (respects RLS).
 * Use for client-side queries (future RxDB sync).
 */
export function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// --- User helpers ---

export async function findUserByStytchId(stytchUserId: string): Promise<DbUser | null> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('stytch_user_id', stytchUserId)
    .single();
  if (error || !data) return null;
  return data as DbUser;
}

export async function upsertUser(stytchUserId: string, fields: { email: string; name?: string }): Promise<DbUser> {
  const supabase = getSupabaseServer();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('users')
    .upsert(
      {
        stytch_user_id: stytchUserId,
        email: fields.email.toLowerCase().trim(),
        name: fields.name || null,
        updated_at: now,
      },
      { onConflict: 'stytch_user_id' }
    )
    .select()
    .single();
  if (error) throw new Error(`Failed to upsert user: ${error.message}`);
  return data as DbUser;
}

// --- Transaction helpers ---

export async function findTransactions(
  userId: string,
  ticker?: string
): Promise<DbTransaction[]> {
  const supabase = getSupabaseServer();
  let query = supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });

  if (ticker) {
    query = query.eq('ticker', ticker.toUpperCase());
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch transactions: ${error.message}`);
  return (data || []) as DbTransaction[];
}

export async function createTransaction(
  userId: string,
  txn: {
    ticker: string;
    date: string;
    type: 'BUY' | 'SELL' | 'DIV' | 'SPLIT';
    quantity: number;
    price: number;
    amount: number;
    fees?: number;
    notes?: string;
  }
): Promise<DbTransaction> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      ticker: txn.ticker.toUpperCase(),
      date: txn.date,
      type: txn.type,
      quantity: txn.quantity,
      price: txn.price,
      amount: txn.amount,
      fees: txn.fees || 0,
      notes: txn.notes || null,
    })
    .select()
    .single();
  if (error) throw new Error(`Failed to create transaction: ${error.message}`);
  return data as DbTransaction;
}

export async function deleteTransaction(id: string, userId: string): Promise<boolean> {
  const supabase = getSupabaseServer();
  const { error, count } = await supabase
    .from('transactions')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(`Failed to delete transaction: ${error.message}`);
  return (count ?? 0) > 0;
}

// --- StockPrice helpers ---

export async function findStockPrices(
  ticker: string,
  options?: { from?: string; to?: string; limit?: number }
): Promise<DbStockPrice[]> {
  const supabase = getSupabaseServer();
  let query = supabase
    .from('stock_prices')
    .select('*')
    .eq('ticker', ticker.toUpperCase())
    .order('date', { ascending: false });

  if (options?.from) {
    query = query.gte('date', options.from);
  }
  if (options?.to) {
    query = query.lte('date', options.to);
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
  }
): Promise<void> {
  const supabase = getSupabaseServer();
  const { error } = await supabase
    .from('stock_prices')
    .upsert(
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
      { onConflict: 'ticker,date' }
    );
  if (error) throw new Error(`Failed to upsert stock price: ${error.message}`);
}
