import { SIGNAGE_CONFIG } from "@/lib/config/constants";

export interface StockQuote {
  symbol: string;
  /** The company's. */
  name: string;
  price: number;
  /** ISO 4217. */
  currency: string;
  /** Since the last close, when the source knows it. */
  changePercent: number | null;
}

export interface FoundShare {
  symbol: string;
  name: string;
  /** Where it is traded. The same company can be on several. */
  exchange: string;
}

/** The shares a family follows. */
export interface FamilyShares {
  symbols: readonly string[];
  /** Nobody chose them: they are what every family starts with. */
  isUsual: boolean;
  /** Only parents may. */
  canChange: boolean;
}

/** Opens the page at choosing, instead of at the prices. */
export const CHOOSE_SHARES = "choose";

// Symbols go into the price source's address, so take only the characters that
// real ones use.
const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,20}$/;

/** The symbols without doubles, or null when that isn't a list to follow. */
export function readShares(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS) return null;
  const isSymbol = (one: unknown) =>
    typeof one === "string" && SYMBOL_PATTERN.test(one);
  return value.every(isSymbol) ? [...new Set<string>(value)] : null;
}

/** What a family follows until a parent chooses. */
export function usualShares(): readonly string[] {
  const set = (process.env.SIGNAGE_STOCK_SYMBOLS ?? "")
    .split(",")
    .map((symbol) => symbol.trim().toUpperCase())
    .filter((symbol) => SYMBOL_PATTERN.test(symbol));
  return set.length > 0 ? set : SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS;
}
