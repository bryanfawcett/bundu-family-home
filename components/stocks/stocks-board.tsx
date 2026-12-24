"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "@/components/ui/icons";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { BackToDisplay } from "@/components/layout/back-to-display";
import {
  useExchangeRates,
  useSignageStocks,
  useSignageWeather,
} from "@/lib/hooks/use-signage-data";
import { useSignageStore } from "@/lib/stores/signage-store";

interface QuoteProps {
  name: string;
  price: string;
  /** Missing when the source gives no change since the last close. */
  changePercent?: number | null;
}

function Quote({ name, price, changePercent }: QuoteProps) {
  const up = (changePercent ?? 0) >= 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <li className="flex items-center justify-between gap-4 rounded-xl bg-stone-800 px-6 py-4">
      <span className="font-semibold">{name}</span>
      <span className="flex items-center gap-4 tabular-nums">
        {price}
        {typeof changePercent === "number" && (
          <span
            className={`flex min-w-[4.5em] items-center justify-end font-semibold ${up ? "text-emerald-400" : "text-red-300"}`}
          >
            <Arrow aria-hidden="true" className="h-[1em] w-[1em]" />
            <span className="sr-only">{up ? "up" : "down"}</span>
            {Math.abs(changePercent).toFixed(1)}%
          </span>
        )}
      </span>
    </li>
  );
}

function Quotes({
  title,
  loading,
  quotes,
}: {
  title: string;
  loading: boolean;
  quotes: QuoteProps[];
}) {
  let content: ReactNode = (
    <ul className="space-y-3.5">
      {quotes.map((quote) => (
        <Quote key={quote.name} {...quote} />
      ))}
    </ul>
  );
  if (quotes.length === 0) {
    content = (
      <p role="status" className="text-stone-300">
        {loading ? "Loading..." : "No prices right now. They will come back."}
      </p>
    );
  }
  return (
    <section className="space-y-5">
      <h2 className="text-[1.3em] font-semibold leading-tight">{title}</h2>
      {content}
    </section>
  );
}

/** Share prices and exchange rates, kept off the display the family shares. */
export function StocksBoard() {
  // Symbols come from SIGNAGE_STOCK_SYMBOLS on the server (or its defaults)
  const stocks = useSignageStocks();
  const rates = useExchangeRates();

  // Quotes arrive in US dollars. Only a device in Singapore converts them.
  const location = useSignageStore((s) => s.weatherLocation);
  const { data: weather } = useSignageWeather(location);
  const sgdRate =
    weather?.location.country === "SG"
      ? rates.data?.rates?.find((r) => r.pair === "SGD/USD")
      : undefined;
  const inLocalMoney = (usd: number) =>
    sgdRate ? `S$${(usd / sgdRate.rate).toFixed(2)}` : `$${usd.toFixed(2)}`;

  return (
    <div className="min-h-screen bg-stone-950 text-stone-50">
      <AppHeader dark />
      <main
        id="main-content"
        className="mx-auto max-w-[56em] space-y-10 px-6 pb-[max(8rem,22vmin)] pt-12 text-[clamp(1.125rem,3vmin,2.5rem)] leading-relaxed"
      >
        <h1 className="text-[1.8em] font-semibold leading-tight">
          Stocks and exchange rates
        </h1>
        <div className="grid gap-10 md:grid-cols-2">
          <Quotes
            title="Shares"
            loading={stocks.isLoading}
            quotes={(stocks.data?.stocks ?? []).map((stock) => ({
              name: stock.symbol,
              price: inLocalMoney(stock.price),
              changePercent: stock.changePercent,
            }))}
          />
          <Quotes
            title="Exchange rates and metals"
            loading={rates.isLoading}
            quotes={(rates.data?.rates ?? []).map((rate) => ({
              name: rate.label,
              price: rate.pair.startsWith("XA")
                ? `$${rate.rate.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
                : rate.rate.toFixed(4),
              changePercent: rate.changePercent,
            }))}
          />
        </div>
      </main>
      <AppNav dark />
      <BackToDisplay onDark />
    </div>
  );
}
