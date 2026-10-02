"use client";

import { useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  useExchangeRates,
  usePortfolioTransactions,
} from "@/lib/hooks/use-signage-data";
import {
  calculateHoldings,
  calculatePortfolioMetrics,
} from "@/lib/utils/portfolio-calculator";
import type { StockQuote } from "@/lib/api/stocks";

function formatCompact(value: number, prefix: string = "$"): string {
  if (Math.abs(value) >= 1000) {
    return `${prefix}${(value / 1000).toFixed(1)}k`;
  }
  return `${prefix}${value.toFixed(0)}`;
}

export function PortfolioSummaryWidget() {
  const { data: txData } = usePortfolioTransactions();
  const transactions = txData?.transactions || [];
  const { data: ratesData } = useExchangeRates();

  // Get USD to SGD conversion rate
  const sgdRate = ratesData?.rates?.find((r) => r.pair === "SGD/USD");
  const usdToSgd = sgdRate ? 1 / sgdRate.rate : null;
  const currency = usdToSgd ? "S$" : "$";

  const tickers = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.ticker)));
  }, [transactions]);

  const { data: stockData } = useQuery<{ stocks: StockQuote[] }>({
    queryKey: ["signage", "portfolio-prices", tickers],
    queryFn: async () => {
      if (tickers.length === 0) return { stocks: [] };
      const res = await fetch(
        `/api/signage/stocks?symbols=${tickers.join(",")}`,
      );
      if (!res.ok) throw new Error("Failed to fetch portfolio prices");
      return res.json();
    },
    enabled: tickers.length > 0,
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });

  const metrics = useMemo(() => {
    if (!stockData?.stocks || tickers.length === 0) return null;

    const priceMap: Record<string, number> = {};
    stockData.stocks.forEach((q) => {
      priceMap[q.symbol] = q.price;
    });

    const holdings = calculateHoldings(transactions, priceMap);
    return calculatePortfolioMetrics(holdings);
  }, [transactions, stockData, tickers]);

  if (!metrics) return null;

  const fx = usdToSgd ?? 1;
  const isPositive = metrics.totalReturn >= 0;
  const Arrow = isPositive ? TrendingUp : TrendingDown;
  const color = isPositive ? "text-emerald-400" : "text-red-400";

  return (
    <div className="flex items-center gap-5 text-white/80">
      <div className="flex items-center gap-1.5">
        <span className="text-base font-bold">Portfolio</span>
        <span className="text-base font-semibold">
          {formatCompact(metrics.totalValue * fx, currency)}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-base font-semibold">Return</span>
        <span className={`flex items-center text-base font-bold ${color}`}>
          <Arrow className="mr-0.5 h-4 w-4" />
          {formatCompact(Math.abs(metrics.totalReturn) * fx, currency)}
        </span>
        <span className={`text-sm font-bold ${color}`}>
          {isPositive ? "+" : ""}
          {metrics.totalReturnPercent.toFixed(1)}%
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-base font-semibold">Divs</span>
        <span className="text-base font-bold text-purple-400">
          {formatCompact(metrics.totalDividends * fx, currency)}
        </span>
      </div>
    </div>
  );
}
