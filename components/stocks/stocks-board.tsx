"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "@/components/ui/icons";
import { ReadingPage } from "@/components/layout/reading-page";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON, LINK } from "@/components/ui/styles";
import { useShares } from "@/lib/family/use-shares";
import { goToPart, useAddressPart } from "@/lib/hooks/use-address-part";
import {
  useExchangeRates,
  useSignageStocks,
  useSignageWeather,
} from "@/lib/hooks/use-signage-data";
import { useAppleApp } from "@/lib/hooks/use-apple-app";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { CHOOSE_SHARES } from "@/lib/signage/shares";
import { useSignageStore } from "@/lib/stores/signage-store";
import { ChooseShares } from "./choose-shares";

const PARTS = [CHOOSE_SHARES];

/** Says which dollar it is, except for the US one. */
const money = (amount: number, currency: string) =>
  currency === "SGD"
    ? `S$${amount.toFixed(2)}`
    : amount.toLocaleString("en-US", { style: "currency", currency });

interface QuoteProps {
  name: string;
  /** Its short name, under the full one. */
  symbol?: string;
  price: string;
  /** Missing when the source gives no change since the last close. */
  changePercent?: number | null;
}

function Quote({ name, symbol, price, changePercent }: QuoteProps) {
  const up = (changePercent ?? 0) >= 0;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <li className="flex items-center justify-between gap-4 py-3.5">
      <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
        {name}
        {symbol && (
          <span className="block font-normal text-muted-foreground">
            {symbol}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-4 tabular-nums">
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
  none = "No prices right now. They will come back.",
  quotes,
  children,
}: {
  title: string;
  loading: boolean;
  /** What to say when there are none. */
  none?: string;
  quotes: QuoteProps[];
  children?: ReactNode;
}) {
  let content: ReactNode = (
    <ul className="divide-y divide-border">
      {quotes.map((quote) => (
        <Quote key={quote.symbol ?? quote.name} {...quote} />
      ))}
    </ul>
  );
  if (quotes.length === 0) {
    content = (
      <p role="status" className="text-muted-foreground">
        {loading ? "Loading..." : none}
      </p>
    );
  }
  return (
    <SettingsCard title={title}>
      {content}
      {children}
    </SettingsCard>
  );
}

/** Share prices and exchange rates, kept off the display the family shares. */
export function StocksBoard() {
  return useAppleApp() ? <CentralBankRates /> : <AllPrices />;
}

/** The only prices the iPhone and iPad app may show. */
function CentralBankRates() {
  const rates = useExchangeRates();
  return (
    <ReadingPage title="Exchange rates" className="space-y-5">
      <Quotes
        title="Against the US dollar"
        loading={rates.isLoading}
        quotes={(rates.data?.rates ?? [])
          .filter(({ source }) => source === "ecb")
          .map(({ label, rate }) => ({ name: label, price: rate.toFixed(4) }))}
      >
        <p className="text-muted-foreground">
          Worked out from the euro reference rates of the{" "}
          <a href="https://www.ecb.europa.eu" className={LINK}>
            European Central Bank
          </a>
          .
        </p>
      </Quotes>
      <p>
        Share prices are on the website. Open home.bundu.family/stocks in a
        browser.
      </p>
    </ReadingPage>
  );
}

function AllPrices() {
  const tvApp = useTvApp();
  // The room shares a parent's account on a TV, so a TV only shows them.
  const { data: shares } = useShares({ enabled: !tvApp });
  const part = useAddressPart(PARTS);
  const stocks = useSignageStocks();
  const rates = useExchangeRates();

  // Only a device in Singapore converts US dollars.
  const location = useSignageStore((s) => s.weatherLocation);
  const { data: weather } = useSignageWeather(location);
  const sgdRate =
    weather?.location.country === "SG"
      ? rates.data?.rates?.find((r) => r.pair === "SGD/USD")
      : undefined;
  const inLocalMoney = (price: number, currency: string) =>
    sgdRate && currency === "USD"
      ? money(price / sgdRate.rate, "SGD")
      : money(price, currency);

  if (part === CHOOSE_SHARES && !tvApp) {
    return (
      <ReadingPage
        title="Choose shares"
        className="space-y-5"
        back={{ label: "Stocks", onSelect: () => goToPart("") }}
      >
        <ChooseShares />
      </ReadingPage>
    );
  }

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
            name: stock.name,
            symbol: stock.symbol,
            price: inLocalMoney(stock.price, stock.currency),
            changePercent: stock.changePercent,
          }))}
          none={
            stocks.data?.symbols.length === 0
              ? "Your family follows no shares."
              : undefined
          }
        >
          {tvApp && (
            <p className="text-muted-foreground">
              A parent can choose these on a phone or computer, at
              home.bundu.family/stocks.
            </p>
          )}
          {!tvApp && shares?.canChange && (
            <button
              type="button"
              onClick={() => goToPart(CHOOSE_SHARES)}
              className={BUTTON.outline}
            >
              Choose shares
            </button>
          )}
        </Quotes>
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
