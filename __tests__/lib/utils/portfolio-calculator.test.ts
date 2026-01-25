import { describe, it, expect } from '@jest/globals';

// Mock portfolio calculator tests
describe('Portfolio Calculator', () => {
  describe('Holdings Calculation', () => {
    it('should calculate total value correctly', () => {
      const holdings = [
        { quantity: 10, currentPrice: 100 },
        { quantity: 5, currentPrice: 200 },
      ];

      const totalValue = holdings.reduce(
        (sum, holding) => sum + holding.quantity * holding.currentPrice,
        0
      );

      expect(totalValue).toBe(2000); // 10*100 + 5*200
    });

    it('should handle empty holdings', () => {
      const holdings: Array<{ quantity: number; currentPrice: number }> = [];

      const totalValue = holdings.reduce(
        (sum, holding) => sum + holding.quantity * holding.currentPrice,
        0
      );

      expect(totalValue).toBe(0);
    });

    it('should calculate average cost basis', () => {
      const transactions = [
        { type: 'BUY', quantity: 10, price: 100 },
        { type: 'BUY', quantity: 10, price: 120 },
      ];

      const totalCost = transactions.reduce(
        (sum, tx) => sum + tx.quantity * tx.price,
        0
      );
      const totalQuantity = transactions.reduce(
        (sum, tx) => sum + tx.quantity,
        0
      );
      const avgCost = totalCost / totalQuantity;

      expect(avgCost).toBe(110); // (10*100 + 10*120) / 20
    });
  });

  describe('Performance Metrics', () => {
    it('should calculate return percentage', () => {
      const costBasis = 1000;
      const currentValue = 1500;
      const returnPct = ((currentValue - costBasis) / costBasis) * 100;

      expect(returnPct).toBe(50); // 50% gain
    });

    it('should handle negative returns', () => {
      const costBasis = 1000;
      const currentValue = 800;
      const returnPct = ((currentValue - costBasis) / costBasis) * 100;

      expect(returnPct).toBe(-20); // 20% loss
    });
  });

  describe('Diversification Score', () => {
    it('should penalize concentrated positions', () => {
      const positions = [
        { value: 5000, totalValue: 10000 }, // 50% concentration
        { value: 3000, totalValue: 10000 }, // 30% concentration
        { value: 2000, totalValue: 10000 }, // 20% concentration
      ];

      const maxConcentration = Math.max(
        ...positions.map(p => (p.value / p.totalValue) * 100)
      );

      expect(maxConcentration).toBeGreaterThan(40); // Over-concentrated
    });

    it('should reward diversified portfolio', () => {
      const positions = Array(10).fill({ value: 1000, totalValue: 10000 });

      const maxConcentration = Math.max(
        ...positions.map(p => (p.value / p.totalValue) * 100)
      );

      expect(maxConcentration).toBeLessThanOrEqual(10); // Well diversified
    });
  });
});
