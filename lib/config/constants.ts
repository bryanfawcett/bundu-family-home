/**
 * Application Constants
 *
 * Centralized configuration for magic numbers and values used throughout the application.
 * This improves maintainability and makes values self-documenting.
 */

// Signage Dashboard Configuration
export const SIGNAGE_CONFIG = {
  WEATHER_REFETCH_MS: 30 * 60 * 1000,
  /** How long the last weather is shown when no newer one can be had. */
  WEATHER_KEPT_MS: 3 * 60 * 60 * 1000,
  STOCKS_REFETCH_MS: 60 * 1000,
  CURSOR_HIDE_MS: 3000,
  /** Long enough to read the bar and find the remote. */
  TV_NAV_HIDE_MS: 10_000,
  /** What a family follows until a parent chooses. */
  DEFAULT_STOCK_SYMBOLS: ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"],
  /** The most a family can follow: each is a request to the price source. */
  MAX_STOCK_SYMBOLS: 30,
  /** How long a price or exchange rate source may take to answer. */
  SOURCE_TIMEOUT_MS: 5_000,
  /** Headlines shown per news region in the centre column. */
  NEWS_HEADLINES_SHOWN: 5,
  /** Browser geolocation: answer timeout and how old a cached fix may be. */
  GPS_TIMEOUT_MS: 15_000,
  GPS_MAX_AGE_MS: 10 * 60 * 1000,
  /** A computer with no Wi-Fi can be this wrong about where it is, or worse. */
  GPS_MAX_ERROR_M: 10_000,
} as const;
