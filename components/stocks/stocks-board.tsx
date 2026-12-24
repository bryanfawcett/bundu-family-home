"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "@/components/ui/icons";
import { ReadingPage } from "@/components/layout/reading-page";
import { SettingsCard } from "@/components/ui/settings-parts";
import {
  useExchangeRates,
  useSignageStocks,
  useSignageWeather,
} from "@/lib/hooks/use-signage-data";
import { useTvApp } from "@/lib/hooks/use-tv-app";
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
    <li className="flex items-center justify-between gap-4 py-3.5">
      <span className="font-medium">{name}</span>
      <span className="flex items-center gap-4 tabular-nums">
        {price}
        {typeof changePercent === "number" && (
          <span
            className={`flex min-w-[4.5em] items-center justify-end font-semibold ${up ? "text-success-text" : "text-destructive"}`}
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
    <ul className="divide-y divide-border">
      {quotes.map((quote) => (
        <Quote key={quote.name} {...quote} />
      ))}
    </ul>
  );
  if (quotes.length === 0) {
    content = (
      <p role="status" className="text-muted-foreground">
        {loading ? "Loading..." : "No prices right now. They will come back."}
      </p>
    );
  }
  return <SettingsCard title={title}>{content}</SettingsCard>;
}

/** Share prices and exchange rates, kept off the display the family shares. */
export function StocksBoard() {
  const tvApp = useTvApp();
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
    <ReadingPage
      title="Stocks and exchange rates"
      className="space-y-5"
      forTv
      // A bright page would light up a dark living room.
      dark={tvApp}
    >
      <div className="grid items-start gap-5 md:grid-cols-2">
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
    </ReadingPage>
  );
}
