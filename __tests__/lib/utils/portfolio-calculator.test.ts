import { describe, it, expect } from "@jest/globals";
import {
  calculateHoldings,
  calculatePortfolioMetrics,
  calculateSectorAllocation,
  calculateDiversificationScore,
} from "@/lib/utils/portfolio-calculator";
import { Transaction } from "@/lib/stores/portfolio-store";

function makeTxn(
  overrides: Partial<Transaction> & {
    ticker: string;
    type: Transaction["type"];
  },
): Transaction {
  return {
    id: `txn_${Math.random()}`,
    date: "2024-01-01",
    quantity: 0,
    price: 0,
    amount: 0,
    ...overrides,
  };
}

describe("Portfolio Calculator", () => {
  describe("calculateHoldings", () => {
    it("should calculate holdings from BUY transactions", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 5,
          price: 160,
          amount: 800,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 170 });

      expect(holdings).toHaveLength(1);
      expect(holdings[0].ticker).toBe("AAPL");
      expect(holdings[0].quantity).toBe(15);
      expect(holdings[0].currentPrice).toBe(170);
      expect(holdings[0].marketValue).toBe(2550); // 15 * 170
    });

    it("should handle empty transactions", () => {
      const holdings = calculateHoldings([], {});
      expect(holdings).toHaveLength(0);
    });

    it("should handle SELL transactions correctly", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "SELL",
          quantity: 5,
          price: 170,
          amount: 850,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 180 });

      expect(holdings).toHaveLength(1);
      expect(holdings[0].quantity).toBe(5);
    });

    it("should handle DIV transactions", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "DIV",
          quantity: 0,
          price: 0,
          amount: 50,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 160 });

      expect(holdings[0].dividends).toBe(50);
      expect(holdings[0].totalReturn).toBe(holdings[0].unrealizedGain + 50);
    });

    it("should handle SPLIT transactions", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 1,
          price: 1000,
          amount: 1000,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "SPLIT",
          quantity: 9,
          price: 0,
          amount: 0,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 100 });

      expect(holdings[0].quantity).toBe(10); // 1 + 9 from split
      expect(holdings[0].totalCost).toBe(1000); // Cost unchanged after split
    });

    it("should handle mixed BUY/SELL/DIV/SPLIT for same ticker", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 100,
          amount: 1000,
          date: "2024-01-01",
        }),
        makeTxn({
          ticker: "AAPL",
          type: "DIV",
          quantity: 0,
          price: 0,
          amount: 20,
          date: "2024-02-01",
        }),
        makeTxn({
          ticker: "AAPL",
          type: "SPLIT",
          quantity: 10,
          price: 0,
          amount: 0,
          date: "2024-03-01",
        }),
        makeTxn({
          ticker: "AAPL",
          type: "SELL",
          quantity: 5,
          price: 60,
          amount: 300,
          date: "2024-04-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 55 });

      expect(holdings[0].quantity).toBe(15); // 10 + 10 (split) - 5 (sell)
      expect(holdings[0].dividends).toBe(20);
    });

    it("should filter out near-zero positions", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 100,
          amount: 1000,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "SELL",
          quantity: 10,
          price: 110,
          amount: 1100,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 110 });
      expect(holdings).toHaveLength(0); // Fully sold
    });

    it("should handle multiple tickers", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "MSFT",
          type: "BUY",
          quantity: 5,
          price: 300,
          amount: 1500,
        }),
        makeTxn({
          ticker: "GOOG",
          type: "BUY",
          quantity: 3,
          price: 100,
          amount: 300,
        }),
      ];

      const holdings = calculateHoldings(transactions, {
        AAPL: 160,
        MSFT: 310,
        GOOG: 110,
      });

      expect(holdings).toHaveLength(3);
      // Sorted by market value descending
      expect(holdings[0].ticker).toBe("AAPL"); // 1600
      expect(holdings[1].ticker).toBe("MSFT"); // 1550
    });

    it("should use avg cost as fallback when no current price available", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
      ];

      const holdings = calculateHoldings(transactions, {}); // No prices

      expect(holdings[0].currentPrice).toBe(150); // Falls back to avg cost
    });

    it("should include fees in cost basis", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
          fees: 10,
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 160 });

      expect(holdings[0].totalCost).toBe(1510); // 1500 + 10 fees
    });
  });

  describe("calculatePortfolioMetrics", () => {
    it("should calculate aggregate metrics", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "MSFT",
          type: "BUY",
          quantity: 5,
          price: 300,
          amount: 1500,
        }),
      ];

      const holdings = calculateHoldings(transactions, {
        AAPL: 160,
        MSFT: 310,
      });
      const metrics = calculatePortfolioMetrics(holdings);

      expect(metrics.totalValue).toBe(3150); // 1600 + 1550
      expect(metrics.totalCost).toBe(3000); // 1500 + 1500
      expect(metrics.totalGain).toBe(150);
      expect(metrics.totalGainPercent).toBe(5); // 150/3000 * 100
    });

    it("should handle empty holdings", () => {
      const metrics = calculatePortfolioMetrics([]);

      expect(metrics.totalValue).toBe(0);
      expect(metrics.totalCost).toBe(0);
      expect(metrics.totalGainPercent).toBe(0);
      expect(metrics.totalReturnPercent).toBe(0);
    });

    it("should include dividends in total return", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 100,
          amount: 1000,
        }),
        makeTxn({
          ticker: "AAPL",
          type: "DIV",
          quantity: 0,
          price: 0,
          amount: 50,
          date: "2024-02-01",
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 110 });
      const metrics = calculatePortfolioMetrics(holdings);

      expect(metrics.totalDividends).toBe(50);
      expect(metrics.totalReturn).toBe(150); // 100 gain + 50 dividends
    });
  });

  describe("calculateSectorAllocation", () => {
    it("should group holdings by sector", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "MSFT",
          type: "BUY",
          quantity: 5,
          price: 300,
          amount: 1500,
        }),
        makeTxn({
          ticker: "JPM",
          type: "BUY",
          quantity: 10,
          price: 100,
          amount: 1000,
        }),
      ];

      const holdings = calculateHoldings(transactions, {
        AAPL: 150,
        MSFT: 300,
        JPM: 100,
      });
      const allocation = calculateSectorAllocation(holdings);

      const techSector = allocation.find((s) => s.sector === "Technology");
      expect(techSector).toBeDefined();
      expect(techSector!.tickers).toContain("AAPL");
      expect(techSector!.tickers).toContain("MSFT");

      const finSector = allocation.find((s) => s.sector === "Financials");
      expect(finSector).toBeDefined();
      expect(finSector!.tickers).toContain("JPM");
    });

    it("should assign unknown tickers to Other sector", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "XYZA",
          type: "BUY",
          quantity: 10,
          price: 50,
          amount: 500,
        }),
      ];

      const holdings = calculateHoldings(transactions, { XYZA: 50 });
      const allocation = calculateSectorAllocation(holdings);

      expect(allocation[0].sector).toBe("Other");
    });

    it("should sort by value descending", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        }),
        makeTxn({
          ticker: "JPM",
          type: "BUY",
          quantity: 100,
          price: 100,
          amount: 10000,
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 150, JPM: 100 });
      const allocation = calculateSectorAllocation(holdings);

      expect(allocation[0].value).toBeGreaterThanOrEqual(allocation[1].value);
    });
  });

  describe("calculateDiversificationScore", () => {
    it("should return 0 for empty portfolio", () => {
      const result = calculateDiversificationScore([]);
      expect(result.score).toBe(0);
      expect(result.message).toBe("No holdings");
    });

    it("should penalize single-position portfolio", () => {
      const transactions: Transaction[] = [
        makeTxn({
          ticker: "AAPL",
          type: "BUY",
          quantity: 100,
          price: 150,
          amount: 15000,
        }),
      ];

      const holdings = calculateHoldings(transactions, { AAPL: 150 });
      const result = calculateDiversificationScore(holdings);

      // Should be penalized for: concentration > 30%, only 1 position (< 5 recommended)
      expect(result.score).toBeLessThan(75);
      expect(result.suggestions.length).toBeGreaterThan(0);
    });

    it("should reward well-diversified portfolio", () => {
      // Create 10 equally-weighted positions across different sectors
      const tickers = [
        "AAPL",
        "JPM",
        "JNJ",
        "KO",
        "CAT",
        "XOM",
        "LUMN",
        "SPY",
        "GLD",
        "VWO",
      ];
      const transactions: Transaction[] = tickers.map((ticker) =>
        makeTxn({
          ticker,
          type: "BUY",
          quantity: 10,
          price: 100,
          amount: 1000,
        }),
      );

      const prices: Record<string, number> = {};
      tickers.forEach((t) => {
        prices[t] = 100;
      });

      const holdings = calculateHoldings(transactions, prices);
      const result = calculateDiversificationScore(holdings);

      expect(result.score).toBeGreaterThanOrEqual(75);
    });

    it("should penalize too many positions", () => {
      const tickers = Array.from({ length: 35 }, (_, i) => `T${i}`);
      const transactions: Transaction[] = tickers.map((ticker) =>
        makeTxn({ ticker, type: "BUY", quantity: 1, price: 100, amount: 100 }),
      );

      const prices: Record<string, number> = {};
      tickers.forEach((t) => {
        prices[t] = 100;
      });

      const holdings = calculateHoldings(transactions, prices);
      const result = calculateDiversificationScore(holdings);

      expect(result.suggestions.some((s) => s.includes("too many"))).toBe(true);
    });
  });

  // Legacy tests preserved below
  describe("Holdings Calculation (unit)", () => {
    it("should calculate total value correctly", () => {
      const holdings = [
        { quantity: 10, currentPrice: 100 },
        { quantity: 5, currentPrice: 200 },
      ];

      const totalValue = holdings.reduce(
        (sum, holding) => sum + holding.quantity * holding.currentPrice,
        0,
      );

      expect(totalValue).toBe(2000);
    });

    it("should handle empty holdings", () => {
      const holdings: Array<{ quantity: number; currentPrice: number }> = [];

      const totalValue = holdings.reduce(
        (sum, holding) => sum + holding.quantity * holding.currentPrice,
        0,
      );

      expect(totalValue).toBe(0);
    });

    it("should calculate average cost basis", () => {
      const transactions = [
        { type: "BUY", quantity: 10, price: 100 },
        { type: "BUY", quantity: 10, price: 120 },
      ];

      const totalCost = transactions.reduce(
        (sum, tx) => sum + tx.quantity * tx.price,
        0,
      );
      const totalQuantity = transactions.reduce(
        (sum, tx) => sum + tx.quantity,
        0,
      );
      const avgCost = totalCost / totalQuantity;

      expect(avgCost).toBe(110);
    });
  });

  describe("Performance Metrics (unit)", () => {
    it("should calculate return percentage", () => {
      const costBasis = 1000;
      const currentValue = 1500;
      const returnPct = ((currentValue - costBasis) / costBasis) * 100;

      expect(returnPct).toBe(50);
    });

    it("should handle negative returns", () => {
      const costBasis = 1000;
      const currentValue = 800;
      const returnPct = ((currentValue - costBasis) / costBasis) * 100;

      expect(returnPct).toBe(-20);
    });
  });

  describe("Diversification Score (unit)", () => {
    it("should penalize concentrated positions", () => {
      const positions = [
        { value: 5000, totalValue: 10000 },
        { value: 3000, totalValue: 10000 },
        { value: 2000, totalValue: 10000 },
      ];

      const maxConcentration = Math.max(
        ...positions.map((p) => (p.value / p.totalValue) * 100),
      );

      expect(maxConcentration).toBeGreaterThan(40);
    });

    it("should reward diversified portfolio", () => {
      const positions = Array(10).fill({ value: 1000, totalValue: 10000 });

      const maxConcentration = Math.max(
        ...positions.map((p) => (p.value / p.totalValue) * 100),
      );

      expect(maxConcentration).toBeLessThanOrEqual(10);
    });
  });
});
