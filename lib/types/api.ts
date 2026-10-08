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

export function validateTicker(ticker: string): boolean {
  return TICKER_PATTERN.test(ticker.toUpperCase());
}

export function validateDateFormat(date: string): boolean {
  return DATE_PATTERN.test(date);
}
