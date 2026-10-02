import { act } from "@testing-library/react";
import { usePortfolioStore } from "@/lib/stores/portfolio-store";

// Reset store before each test
beforeEach(() => {
  act(() => {
    usePortfolioStore.getState().clearAllData();
  });
});

describe("Portfolio Store", () => {
  describe("addTransaction", () => {
    it("should add a transaction and sort by date", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-02-01",
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        });
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "MSFT",
          type: "BUY",
          quantity: 5,
          price: 300,
          amount: 1500,
        });
      });

      const { transactions } = usePortfolioStore.getState();
      expect(transactions).toHaveLength(2);
      // Should be sorted by date ascending
      expect(transactions[0].ticker).toBe("MSFT");
      expect(transactions[1].ticker).toBe("AAPL");
    });

    it("should generate unique IDs", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        });
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-02",
          ticker: "AAPL",
          type: "BUY",
          quantity: 5,
          price: 155,
          amount: 775,
        });
      });

      const { transactions } = usePortfolioStore.getState();
      expect(transactions[0].id).not.toBe(transactions[1].id);
      expect(transactions[0].id).toMatch(/^txn_/);
    });
  });

  describe("updateTransaction", () => {
    it("should update a transaction by id", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        });
      });

      const id = usePortfolioStore.getState().transactions[0].id;

      act(() => {
        usePortfolioStore.getState().updateTransaction(id, { quantity: 20 });
      });

      const updated = usePortfolioStore.getState().transactions[0];
      expect(updated.quantity).toBe(20);
      expect(updated.ticker).toBe("AAPL"); // Other fields unchanged
    });
  });

  describe("deleteTransaction", () => {
    it("should remove a transaction by id", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        });
      });

      const id = usePortfolioStore.getState().transactions[0].id;

      act(() => {
        usePortfolioStore.getState().deleteTransaction(id);
      });

      expect(usePortfolioStore.getState().transactions).toHaveLength(0);
    });
  });

  describe("watchlist", () => {
    it("should add to watchlist", () => {
      act(() => {
        usePortfolioStore.getState().addToWatchlist("AAPL");
      });

      expect(usePortfolioStore.getState().watchlist).toContain("AAPL");
    });

    it("should not duplicate watchlist entries", () => {
      act(() => {
        usePortfolioStore.getState().addToWatchlist("AAPL");
        usePortfolioStore.getState().addToWatchlist("AAPL");
      });

      expect(usePortfolioStore.getState().watchlist).toEqual(["AAPL"]);
    });

    it("should remove from watchlist", () => {
      act(() => {
        usePortfolioStore.getState().addToWatchlist("AAPL");
        usePortfolioStore.getState().addToWatchlist("MSFT");
        usePortfolioStore.getState().removeFromWatchlist("AAPL");
      });

      expect(usePortfolioStore.getState().watchlist).toEqual(["MSFT"]);
    });
  });

  describe("alerts", () => {
    it("should add an alert with generated id and timestamp", () => {
      act(() => {
        usePortfolioStore.getState().addAlert({
          ticker: "AAPL",
          type: "price_above",
          value: 200,
        });
      });

      const alert = usePortfolioStore.getState().alerts[0];
      expect(alert.id).toMatch(/^alert_/);
      expect(alert.triggered).toBe(false);
      expect(alert.createdAt).toBeTruthy();
      expect(alert.ticker).toBe("AAPL");
    });

    it("should remove an alert", () => {
      act(() => {
        usePortfolioStore.getState().addAlert({
          ticker: "AAPL",
          type: "price_above",
          value: 200,
        });
      });

      const id = usePortfolioStore.getState().alerts[0].id;

      act(() => {
        usePortfolioStore.getState().removeAlert(id);
      });

      expect(usePortfolioStore.getState().alerts).toHaveLength(0);
    });

    it("should trigger an alert", () => {
      act(() => {
        usePortfolioStore.getState().addAlert({
          ticker: "AAPL",
          type: "price_above",
          value: 200,
        });
      });

      const id = usePortfolioStore.getState().alerts[0].id;

      act(() => {
        usePortfolioStore.getState().triggerAlert(id);
      });

      expect(usePortfolioStore.getState().alerts[0].triggered).toBe(true);
    });
  });

  describe("importTransactions", () => {
    it("should replace all transactions and sort by date", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "OLD",
          type: "BUY",
          quantity: 1,
          price: 1,
          amount: 1,
        });
      });

      act(() => {
        usePortfolioStore.getState().importTransactions([
          {
            id: "txn_1",
            date: "2024-03-01",
            ticker: "NEW1",
            type: "BUY",
            quantity: 10,
            price: 100,
            amount: 1000,
          },
          {
            id: "txn_2",
            date: "2024-01-01",
            ticker: "NEW2",
            type: "BUY",
            quantity: 5,
            price: 200,
            amount: 1000,
          },
        ]);
      });

      const { transactions } = usePortfolioStore.getState();
      expect(transactions).toHaveLength(2);
      expect(transactions[0].ticker).toBe("NEW2"); // Earlier date first
      expect(transactions[1].ticker).toBe("NEW1");
    });
  });

  describe("clearAllData", () => {
    it("should reset all state", () => {
      act(() => {
        usePortfolioStore.getState().addTransaction({
          date: "2024-01-01",
          ticker: "AAPL",
          type: "BUY",
          quantity: 10,
          price: 150,
          amount: 1500,
        });
        usePortfolioStore.getState().addToWatchlist("MSFT");
        usePortfolioStore.getState().addAlert({
          ticker: "AAPL",
          type: "price_above",
          value: 200,
        });
        usePortfolioStore.getState().setLastUpdate("2024-01-01");
      });

      act(() => {
        usePortfolioStore.getState().clearAllData();
      });

      const state = usePortfolioStore.getState();
      expect(state.transactions).toHaveLength(0);
      expect(state.watchlist).toHaveLength(0);
      expect(state.alerts).toHaveLength(0);
      expect(state.lastUpdate).toBeNull();
    });
  });
});
