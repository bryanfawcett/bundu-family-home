/**
 * OpenAPI-style request/response type schemas.
 * Provides typed envelopes and validation for all API routes.
 */

/** Standard API response envelope (OpenAPI response schema) */
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
  meta?: {
    count?: number;
    page?: number;
    total?: number;
  };
}

/** Standard error response */
export interface ApiError {
  error: string;
  status: number;
  details?: Record<string, string>;
}

// --- Transaction schemas ---

export type TransactionType = "BUY" | "SELL" | "DIV" | "SPLIT";

/** POST /api/transactions request body */
export interface TransactionRequest {
  ticker: string;
  date: string;
  type: TransactionType;
  quantity: number;
  price: number;
  amount?: number;
  fees?: number;
  notes?: string;
}

/** Transaction response object */
export interface TransactionResponse {
  _id: string;
  userId: string;
  ticker: string;
  date: string;
  type: TransactionType;
  quantity: number;
  price: number;
  amount: number;
  fees: number;
  notes?: string;
}

// --- Price schemas ---

/** GET /api/prices query parameters */
export interface PriceHistoryParams {
  ticker: string;
  from?: string;
  to?: string;
  limit?: number;
}

/** Stock price data point */
export interface StockPricePoint {
  ticker: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

/** Stock quote (real-time) */
export interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume?: number;
}

// --- Validation helpers ---

const TICKER_PATTERN = /^[A-Z]{1,5}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const TRANSACTION_REQUIRED_FIELDS: (keyof TransactionRequest)[] = [
  "ticker",
  "date",
  "type",
  "quantity",
  "price",
];

export function validateTicker(ticker: string): boolean {
  return TICKER_PATTERN.test(ticker.toUpperCase());
}

export function validateDateFormat(date: string): boolean {
  return DATE_PATTERN.test(date);
}

export function validateTransactionRequest(
  body: Record<string, unknown>,
): { valid: true; data: TransactionRequest } | { valid: false; error: string } {
  const missing = TRANSACTION_REQUIRED_FIELDS.filter(
    (field) => body[field] === undefined || body[field] === null,
  );

  if (missing.length > 0) {
    return {
      valid: false,
      error: `Missing required fields: ${missing.join(", ")}`,
    };
  }

  const ticker = String(body.ticker);
  if (!validateTicker(ticker)) {
    return {
      valid: false,
      error: "Invalid ticker symbol format (1-5 uppercase letters)",
    };
  }

  const validTypes: TransactionType[] = ["BUY", "SELL", "DIV", "SPLIT"];
  if (!validTypes.includes(body.type as TransactionType)) {
    return {
      valid: false,
      error: `Invalid transaction type. Must be one of: ${validTypes.join(", ")}`,
    };
  }

  return {
    valid: true,
    data: {
      ticker: ticker.toUpperCase(),
      date: String(body.date),
      type: body.type as TransactionType,
      quantity: Number(body.quantity),
      price: Number(body.price),
      amount: body.amount !== undefined ? Number(body.amount) : undefined,
      fees: body.fees !== undefined ? Number(body.fees) : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
    },
  };
}
