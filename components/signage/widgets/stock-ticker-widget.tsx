"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  useSignageStocks,
  useExchangeRates,
  useSignageWeather,
} from "@/lib/hooks/use-signage-data";
import { useSignageStore } from "@/lib/stores/signage-store";

export function StockTickerWidget() {
  // Symbols come from SIGNAGE_STOCK_SYMBOLS on the server (or its defaults)
  const { data } = useSignageStocks();
  const { data: ratesData } = useExchangeRates();
  const stocks = data?.stocks || [];

  // Quotes arrive in US dollars. Only a display in Singapore converts them.
  const location = useSignageStore((s) => s.weatherLocation);
  const { data: weather } = useSignageWeather(location);
  const sgdRate =
    weather?.location.country === "SG"
      ? ratesData?.rates?.find((r) => r.pair === "SGD/USD")
      : undefined;
  const usdToSgd = sgdRate ? 1 / sgdRate.rate : null;

  if (stocks.length === 0) return null;

  const displayStocks = stocks.slice(0, 8);

  return (
    <div className="flex items-center gap-5 text-foreground">
      {displayStocks.map((stock) => {
        const isPositive = stock.change >= 0;
        const changeColor = isPositive
          ? "text-leaf-bright"
          : "text-destructive";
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
