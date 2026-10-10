/**
 * Application Constants
 *
 * Centralized configuration for magic numbers and values used throughout the application.
 * This improves maintainability and makes values self-documenting.
 */

// Price Fetching Configuration
export const PRICE_FETCH_CONFIG = {
  RATE_LIMIT_DELAY_MS: 200, // Delay between API requests
  BACKFILL_RATE_LIMIT_DELAY_MS: 1000, // Delay between stocks when backfilling
} as const;

// API Limits
export const API_LIMITS = {
  MAX_PRICE_HISTORY_LIMIT: 365,
  DEFAULT_PRICE_HISTORY_LIMIT: 365,
} as const;

// Signage Dashboard Configuration
export const SIGNAGE_CONFIG = {
  WEATHER_REFETCH_MS: 30 * 60 * 1000,
  STOCKS_REFETCH_MS: 60 * 1000,
  CURSOR_HIDE_MS: 3000,
  DEFAULT_STOCK_SYMBOLS: ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"],
  /** Headlines shown per news region in the centre column. */
  NEWS_HEADLINES_SHOWN: 5,
  /** Browser geolocation: answer timeout and how old a cached fix may be. */
  GPS_TIMEOUT_MS: 15_000,
  GPS_MAX_AGE_MS: 10 * 60 * 1000,
  /** Reverse-geocode (place name) request timeout. */
  REVERSE_GEOCODE_TIMEOUT_MS: 5_000,
} as const;
