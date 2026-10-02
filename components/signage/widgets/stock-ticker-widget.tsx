"use client";

import { useMemo } from "react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  useSignageStocks,
  useExchangeRates,
  usePortfolioTransactions,
} from "@/lib/hooks/use-signage-data";

export function StockTickerWidget() {
  const { data: txData } = usePortfolioTransactions();
  const transactions = txData?.transactions || [];
  const portfolioSymbols = useMemo(() => {
    const symbols = Array.from(new Set(transactions.map((t) => t.ticker)));
    return symbols.length > 0 ? symbols : undefined;
  }, [transactions]);

  const { data } = useSignageStocks(portfolioSymbols);
  const { data: ratesData } = useExchangeRates();
  const stocks = data?.stocks || [];

  // Get USD to SGD conversion rate
  const sgdRate = ratesData?.rates?.find((r) => r.pair === "SGD/USD");
  const usdToSgd = sgdRate ? 1 / sgdRate.rate : null;

  if (stocks.length === 0) return null;

  const displayStocks = stocks.slice(0, 8);

  return (
    <div className="flex items-center gap-5 text-white/80">
      {displayStocks.map((stock) => {
        const isPositive = stock.change >= 0;
        const changeColor = isPositive ? "text-emerald-400" : "text-red-400";
        const Arrow = isPositive ? ArrowUpRight : ArrowDownRight;
        const price = usdToSgd ? stock.price * usdToSgd : stock.price;
        const currency = usdToSgd ? "S$" : "$";
        return (
          <div key={stock.symbol} className="flex items-center gap-1.5">
            <span className="text-base font-bold">{stock.symbol}</span>
            <span className="text-base font-semibold">
              {currency}
              {price.toFixed(2)}
            </span>
            <span
              className={`flex items-center text-sm font-bold ${changeColor}`}
            >
              <Arrow className="h-4 w-4" />
              {Math.abs(stock.changePercent).toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}
