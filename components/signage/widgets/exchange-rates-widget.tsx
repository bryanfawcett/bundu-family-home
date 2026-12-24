"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useExchangeRates } from "@/lib/hooks/use-signage-data";

export function ExchangeRatesWidget() {
  const { data } = useExchangeRates();
  const rates = data?.rates || [];

  if (rates.length === 0) return null;

  return (
    <div className="flex items-center gap-5 text-foreground">
      {rates.map((rate) => {
        const isCommodity = rate.pair.startsWith("XA");
        const hasChange = rate.change !== undefined && rate.change !== null;
        const isPositive = hasChange && (rate.change ?? 0) >= 0;
        const changeColor = !hasChange
          ? "text-muted-foreground"
          : isPositive
            ? "text-leaf-bright"
            : "text-destructive";
        const Arrow = isPositive ? ArrowUpRight : ArrowDownRight;

        return (
          <div key={rate.pair} className="flex items-center gap-1.5">
            <span className="text-base font-bold">{rate.label}</span>
            <span className="text-base font-semibold">
              {isCommodity
                ? `$${rate.rate.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
                : rate.rate.toFixed(4)}
            </span>
            {hasChange && (
              <span
                className={`flex items-center text-sm font-bold ${changeColor}`}
              >
                <Arrow className="h-4 w-4" />
                {Math.abs(rate.changePercent ?? 0).toFixed(1)}%
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
