import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Transaction {
  id: string;
  date: string;
  ticker: string;
  type: "BUY" | "SELL" | "DIV" | "SPLIT";
  quantity: number;
  price: number;
  amount: number;
  fees?: number;
  notes?: string;
}

export interface Holding {
  ticker: string;
  quantity: number;
  avgCost: number;
  totalCost: number;
  currentPrice: number;
  marketValue: number;
  unrealizedGain: number;
  unrealizedGainPercent: number;
  dividends: number;
  totalReturn: number;
  totalReturnPercent: number;
}

export interface PortfolioSnapshot {
  date: string;
  totalValue: number;
  totalCost: number;
  totalGain: number;
  totalGainPercent: number;
}

export interface Alert {
  id: string;
  ticker: string;
  type: "price_above" | "price_below" | "percent_change";
  value: number;
  triggered: boolean;
  createdAt: string;
}

interface PortfolioState {
  // Data
  transactions: Transaction[];
  portfolioHistory: PortfolioSnapshot[];
  watchlist: string[];
  alerts: Alert[];
  lastUpdate: string | null;

  // Actions
  addTransaction: (transaction: Omit<Transaction, "id">) => void;
  updateTransaction: (id: string, transaction: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;

  addToWatchlist: (ticker: string) => void;
  removeFromWatchlist: (ticker: string) => void;

  addAlert: (alert: Omit<Alert, "id" | "createdAt" | "triggered">) => void;
  removeAlert: (id: string) => void;
  triggerAlert: (id: string) => void;

  addPortfolioSnapshot: (snapshot: PortfolioSnapshot) => void;
  setLastUpdate: (date: string) => void;

  // Utilities
  importTransactions: (transactions: Transaction[]) => void;
  clearAllData: () => void;
}

export const usePortfolioStore = create<PortfolioState>()(
  persist(
    (set, get) => ({
      transactions: [],
      portfolioHistory: [],
      watchlist: [],
      alerts: [],
      lastUpdate: null,

      addTransaction: (transaction) =>
        set((state) => ({
          transactions: [
            ...state.transactions,
            { ...transaction, id: `txn_${Date.now()}_${Math.random()}` },
          ].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
          ),
        })),

      updateTransaction: (id, transaction) =>
        set((state) => ({
          transactions: state.transactions.map((txn) =>
            txn.id === id ? { ...txn, ...transaction } : txn,
          ),
        })),

      deleteTransaction: (id) =>
        set((state) => ({
          transactions: state.transactions.filter((txn) => txn.id !== id),
        })),

      addToWatchlist: (ticker) =>
        set((state) => ({
          watchlist: state.watchlist.includes(ticker)
            ? state.watchlist
            : [...state.watchlist, ticker],
        })),

      removeFromWatchlist: (ticker) =>
        set((state) => ({
          watchlist: state.watchlist.filter((t) => t !== ticker),
        })),

      addAlert: (alert) =>
        set((state) => ({
          alerts: [
            ...state.alerts,
            {
              ...alert,
              id: `alert_${Date.now()}_${Math.random()}`,
              createdAt: new Date().toISOString(),
              triggered: false,
            },
          ],
        })),

      removeAlert: (id) =>
        set((state) => ({
          alerts: state.alerts.filter((alert) => alert.id !== id),
        })),

      triggerAlert: (id) =>
        set((state) => ({
          alerts: state.alerts.map((alert) =>
            alert.id === id ? { ...alert, triggered: true } : alert,
          ),
        })),

      addPortfolioSnapshot: (snapshot) =>
        set((state) => ({
          portfolioHistory: [...state.portfolioHistory, snapshot].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
          ),
        })),

      setLastUpdate: (date) => set({ lastUpdate: date }),

      importTransactions: (transactions) =>
        set({
          transactions: transactions.sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
          ),
        }),

      clearAllData: () =>
        set({
          transactions: [],
          portfolioHistory: [],
          watchlist: [],
          alerts: [],
          lastUpdate: null,
        }),
    }),
    {
      name: "bundu-family-portfolio",
      version: 1,
    },
  ),
);
