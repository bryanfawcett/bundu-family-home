/**
 * Application Constants
 *
 * Centralized configuration for magic numbers and values used throughout the application.
 * This improves maintainability and makes values self-documenting.
 */

// React Query Configuration
export const QUERY_CONFIG = {
  REFETCH_INTERVAL_MS: 60000, // 1 minute
  STALE_TIME_MS: 30000, // 30 seconds
  HISTORICAL_STALE_TIME_MS: 3600000, // 1 hour
} as const;

// Price Fetching Configuration
export const PRICE_FETCH_CONFIG = {
  RATE_LIMIT_DELAY_MS: 200, // Delay between API requests
  BACKFILL_RATE_LIMIT_DELAY_MS: 1000, // Delay between stocks when backfilling
} as const;

// Diversification Scoring
export const DIVERSIFICATION_CONFIG = {
  // Position concentration thresholds
  MAX_SINGLE_POSITION_PERCENT: 30,
  WARNING_SINGLE_POSITION_PERCENT: 20,

  // Sector concentration thresholds
  MAX_SECTOR_PERCENT: 40,

  // Portfolio size recommendations
  MIN_RECOMMENDED_POSITIONS: 5,
  MAX_RECOMMENDED_POSITIONS: 30,

  // Penalty scores
  HIGH_CONCENTRATION_PENALTY: 20,
  MEDIUM_CONCENTRATION_PENALTY: 10,
  HIGH_SECTOR_CONCENTRATION_PENALTY: 15,
  LOW_POSITION_COUNT_PENALTY: 15,
  HIGH_POSITION_COUNT_PENALTY: 10,

  // Score thresholds
  EXCELLENT_SCORE: 90,
  GOOD_SCORE: 75,
  MODERATE_SCORE: 60,
} as const;

// Chart Configuration
export const CHART_COLORS = [
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#f59e0b', // amber
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#6366f1', // indigo
  '#f97316', // orange
] as const;

// API Limits
export const API_LIMITS = {
  MAX_PRICE_HISTORY_LIMIT: 365,
  DEFAULT_PRICE_HISTORY_LIMIT: 365,
  MAX_TRANSACTIONS_DISPLAY: 50,
} as const;

// Minimum holdings threshold (to filter out dust positions)
export const MIN_POSITION_QUANTITY = 0.001;

// Transaction types
export const TRANSACTION_TYPES = {
  BUY: 'BUY',
  SELL: 'SELL',
  DIVIDEND: 'DIV',
  SPLIT: 'SPLIT',
} as const;
