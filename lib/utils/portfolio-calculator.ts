import {
  Transaction,
  Holding,
  PortfolioSnapshot,
} from "../stores/portfolio-store";
import {
  DIVERSIFICATION_CONFIG,
  MIN_POSITION_QUANTITY,
} from "../config/constants";

export interface PortfolioMetrics {
  totalValue: number;
  totalCost: number;
  totalGain: number;
  totalGainPercent: number;
  totalDividends: number;
  totalReturn: number;
  totalReturnPercent: number;
  dayChange: number;
  dayChangePercent: number;
}

export interface SectorAllocation {
  sector: string;
  value: number;
  percent: number;
  tickers: string[];
}

export function calculateHoldings(
  transactions: Transaction[],
  currentPrices: Record<string, number>,
): Holding[] {
  const holdingsMap: Record<
    string,
    {
      qty: number;
      cost: number;
      divs: number;
    }
  > = {};

  // Process all transactions
  transactions.forEach((txn) => {
    if (!holdingsMap[txn.ticker]) {
      holdingsMap[txn.ticker] = { qty: 0, cost: 0, divs: 0 };
    }

    const holding = holdingsMap[txn.ticker];

    switch (txn.type) {
      case "BUY":
        holding.qty += txn.quantity;
        holding.cost += txn.amount + (txn.fees || 0);
        break;

      case "SELL":
        if (holding.qty > 0) {
          const avgCost = holding.cost / holding.qty;
          holding.cost -= avgCost * txn.quantity;
          holding.qty -= txn.quantity;
        }
        break;

      case "SPLIT":
        // Stock splits increase quantity without changing cost basis
        // Example: 10:1 split of 1 share at $100 cost = 10 shares at $100 total cost = $10 avg cost/share
        holding.qty += txn.quantity;
        // Note: cost basis intentionally unchanged - split doesn't affect total investment
        break;

      case "DIV":
        holding.divs += txn.amount;
        break;
    }
  });

  // Convert to holdings array
  return Object.entries(holdingsMap)
    .filter(([_, data]) => data.qty > MIN_POSITION_QUANTITY) // Filter out zero/negligible positions
    .map(([ticker, data]) => {
      const avgCost = data.cost / data.qty;
      const currentPrice = currentPrices[ticker] || avgCost;
      const marketValue = currentPrice * data.qty;
      const unrealizedGain = marketValue - data.cost;
      const totalReturn = unrealizedGain + data.divs;

      return {
        ticker,
        quantity: data.qty,
        avgCost,
        totalCost: data.cost,
        currentPrice,
        marketValue,
        unrealizedGain,
        unrealizedGainPercent: (unrealizedGain / data.cost) * 100,
        dividends: data.divs,
        totalReturn,
        totalReturnPercent: (totalReturn / data.cost) * 100,
      };
    })
    .sort((a, b) => b.marketValue - a.marketValue);
}

export function calculatePortfolioMetrics(
  holdings: Holding[],
): PortfolioMetrics {
  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);
  const totalCost = holdings.reduce((sum, h) => sum + h.totalCost, 0);
  const totalGain = holdings.reduce((sum, h) => sum + h.unrealizedGain, 0);
  const totalDividends = holdings.reduce((sum, h) => sum + h.dividends, 0);
  const totalReturn = totalGain + totalDividends;

  return {
    totalValue,
    totalCost,
    totalGain,
    totalGainPercent: totalCost > 0 ? (totalGain / totalCost) * 100 : 0,
    totalDividends,
    totalReturn,
    totalReturnPercent: totalCost > 0 ? (totalReturn / totalCost) * 100 : 0,
    dayChange: 0, // Requires historical data
    dayChangePercent: 0,
  };
}

export function calculatePerformanceHistory(
  transactions: Transaction[],
  currentPrices: Record<string, number>,
  historicalPrices: Record<string, Record<string, number>>, // { ticker: { date: price } }
): PortfolioSnapshot[] {
  // Get all unique dates from transactions and historical data
  const dates = new Set<string>();
  transactions.forEach((txn) => dates.add(txn.date.split("T")[0]));

  Object.values(historicalPrices).forEach((tickerPrices) => {
    Object.keys(tickerPrices).forEach((date) => dates.add(date));
  });

  const sortedDates = Array.from(dates).sort();
  const snapshots: PortfolioSnapshot[] = [];

  // Calculate portfolio value for each date
  sortedDates.forEach((date) => {
    const txnsUpToDate = transactions.filter(
      (txn) => txn.date.split("T")[0] <= date,
    );

    // Use historical prices for that date, fallback to current
    const pricesForDate: Record<string, number> = {};
    Object.keys(historicalPrices).forEach((ticker) => {
      pricesForDate[ticker] =
        historicalPrices[ticker][date] || currentPrices[ticker] || 0;
    });

    const holdings = calculateHoldings(txnsUpToDate, pricesForDate);
    const metrics = calculatePortfolioMetrics(holdings);

    snapshots.push({
      date,
      totalValue: metrics.totalValue,
      totalCost: metrics.totalCost,
      totalGain: metrics.totalGain,
      totalGainPercent: metrics.totalGainPercent,
    });
  });

  return snapshots;
}

/**
 * Sector classifications for all tickers in the portfolio
 *
 * Categories:
 * - Technology: Software, hardware, semiconductors, IT services
 * - Financials: Banks, asset management, payment processors
 * - Healthcare: Pharmaceuticals, medical devices, distribution
 * - Consumer Staples: Food, beverages, household products
 * - Industrials: Manufacturing, aerospace, waste management
 * - Energy: Oil, gas, renewable energy
 * - Telecommunications: Telecom services, infrastructure
 * - ETFs: Categorized by focus area
 * - Commodities: Gold, silver, etc.
 */
const SECTOR_MAP: Record<string, string> = {
  // Technology
  AAPL: "Technology",
  MSFT: "Technology",
  GOOGL: "Technology",
  AMZN: "Technology",
  META: "Technology",
  NVDA: "Technology",
  TSLA: "Technology",
  CRM: "Technology",
  SHOP: "Technology",
  NET: "Technology",
  ARM: "Technology",
  SAP: "Technology",
  SMCI: "Technology",
  TSM: "Technology",

  // Financials
  JPM: "Financials",
  BAC: "Financials",
  WFC: "Financials",
  GS: "Financials",
  BLK: "Financials",
  V: "Financials",
  MA: "Financials",

  // Healthcare
  JNJ: "Healthcare",
  PFE: "Healthcare",
  UNH: "Healthcare",
  ABBV: "Healthcare",
  MCK: "Healthcare",

  // Consumer Staples
  KO: "Consumer Staples",
  PEP: "Consumer Staples",
  WMT: "Consumer Staples",
  PG: "Consumer Staples",
  COST: "Consumer Staples",

  // Industrials & Defense
  CAT: "Industrials",
  BA: "Industrials",
  GE: "Industrials",
  LMT: "Industrials",
  GFL: "Industrials",

  // Energy
  XOM: "Energy",
  CVX: "Energy",
  COP: "Energy",

  // Telecommunications
  LUMN: "Telecommunications",

  // Commodities
  GLD: "Commodities",

  // Broad Market ETFs
  SPY: "Broad Market ETF",
  VOO: "Broad Market ETF",
  VTI: "Broad Market ETF",
  VT: "Global ETF",

  // Sector/Style ETFs
  QQQ: "Tech ETF",
  VTV: "Value ETF",
  VUG: "Growth ETF",

  // Regional/Emerging Markets ETFs
  VWO: "Emerging Markets ETF",
  AAXJ: "Asia Pacific ETF",

  // Sector-Specific ETFs
  IXG: "Financial Services ETF",
  BOTZ: "Robotics & AI ETF",
  ARKQ: "Autonomous Tech ETF",
  ICLN: "Clean Energy ETF",
  DRIV: "Electric Vehicles ETF",
  IHAK: "Cybersecurity ETF",
  XT: "Exponential Tech ETF",
  ESGD: "ESG Developed Markets ETF",

  // Bond ETFs
  BNDX: "International Bonds ETF",
};

export function calculateSectorAllocation(
  holdings: Holding[],
): SectorAllocation[] {
  const sectorMap: Record<string, { value: number; tickers: string[] }> = {};

  holdings.forEach((holding) => {
    const sector = SECTOR_MAP[holding.ticker] || "Other";

    if (!sectorMap[sector]) {
      sectorMap[sector] = { value: 0, tickers: [] };
    }

    sectorMap[sector].value += holding.marketValue;
    sectorMap[sector].tickers.push(holding.ticker);
  });

  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);

  return Object.entries(sectorMap)
    .map(([sector, data]) => ({
      sector,
      value: data.value,
      percent: (data.value / totalValue) * 100,
      tickers: data.tickers,
    }))
    .sort((a, b) => b.value - a.value);
}

export function calculateDiversificationScore(holdings: Holding[]): {
  score: number;
  message: string;
  suggestions: string[];
} {
  // Handle empty portfolio
  if (holdings.length === 0) {
    return {
      score: 0,
      message: "No holdings",
      suggestions: [
        "Add positions to your portfolio to begin tracking diversification.",
      ],
    };
  }

  const totalValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);
  const sectorAllocation = calculateSectorAllocation(holdings);

  let score = 100;
  const suggestions: string[] = [];

  // Check position concentration
  const topHolding = holdings[0];
  if (topHolding && totalValue > 0) {
    const topHoldingPercent = (topHolding.marketValue / totalValue) * 100;

    if (
      topHoldingPercent > DIVERSIFICATION_CONFIG.MAX_SINGLE_POSITION_PERCENT
    ) {
      score -= DIVERSIFICATION_CONFIG.HIGH_CONCENTRATION_PENALTY;
      suggestions.push(
        `${topHolding.ticker} represents ${topHoldingPercent.toFixed(1)}% of your portfolio. Consider reducing to under ${DIVERSIFICATION_CONFIG.MAX_SINGLE_POSITION_PERCENT}%.`,
      );
    } else if (
      topHoldingPercent > DIVERSIFICATION_CONFIG.WARNING_SINGLE_POSITION_PERCENT
    ) {
      score -= DIVERSIFICATION_CONFIG.MEDIUM_CONCENTRATION_PENALTY;
      suggestions.push(
        `${topHolding.ticker} is ${topHoldingPercent.toFixed(1)}% of portfolio. Watch concentration risk.`,
      );
    }
  }

  // Check sector concentration
  const topSector = sectorAllocation[0];
  if (
    topSector &&
    topSector.percent > DIVERSIFICATION_CONFIG.MAX_SECTOR_PERCENT
  ) {
    score -= DIVERSIFICATION_CONFIG.HIGH_SECTOR_CONCENTRATION_PENALTY;
    suggestions.push(
      `${topSector.sector} is ${topSector.percent.toFixed(1)}% of portfolio. Diversify across sectors.`,
    );
  }

  // Check number of holdings
  if (holdings.length < DIVERSIFICATION_CONFIG.MIN_RECOMMENDED_POSITIONS) {
    score -= DIVERSIFICATION_CONFIG.LOW_POSITION_COUNT_PENALTY;
    suggestions.push(
      `Only ${holdings.length} positions. Consider adding more for better diversification.`,
    );
  } else if (
    holdings.length > DIVERSIFICATION_CONFIG.MAX_RECOMMENDED_POSITIONS
  ) {
    score -= DIVERSIFICATION_CONFIG.HIGH_POSITION_COUNT_PENALTY;
    suggestions.push(
      `${holdings.length} positions may be too many. Consider consolidating.`,
    );
  }

  // Message based on score
  let message = "";
  if (score >= DIVERSIFICATION_CONFIG.EXCELLENT_SCORE)
    message = "Excellent diversification";
  else if (score >= DIVERSIFICATION_CONFIG.GOOD_SCORE)
    message = "Good diversification";
  else if (score >= DIVERSIFICATION_CONFIG.MODERATE_SCORE)
    message = "Moderate diversification";
  else message = "Poor diversification - high risk";

  return { score, message, suggestions };
}
