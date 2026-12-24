"use client";

import { useSignageStore } from "@/lib/stores/signage-store";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherWidget } from "./widgets/weather-widget";
import { StockTickerWidget } from "./widgets/stock-ticker-widget";
import { NewsWidget } from "./widgets/news-widget";
import { ExchangeRatesWidget } from "./widgets/exchange-rates-widget";
import { FamilyTree } from "@/components/festive/family-tree";
import { QuestPanel } from "@/components/festive/quest-panel";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

export function WidgetOverlay() {
  const visibility = useSignageStore((s) => s.widgetVisibility);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col overflow-hidden p-6">
      {/* Three-column layout */}
      <div className="flex min-h-0 flex-1 gap-6">
        {/* Left column: clock and date, then the family tree and quests */}
        <div className="flex w-full sm:w-96 md:w-[28%] shrink-0 flex-col gap-4 overflow-hidden">
          <div className="shrink-0">
            {visibility.clock && (
              <ComponentErrorBoundary name="Clock">
                <ClockWidget />
              </ComponentErrorBoundary>
            )}
          </div>
          {visibility.quests && (
            <ComponentErrorBoundary name="Quests">
              <div className="min-h-0 flex-1">
                <FamilyTree />
              </div>
              <div className="shrink-0 px-0.5 pb-2">
                <QuestPanel compact />
              </div>
            </ComponentErrorBoundary>
          )}
        </div>

        {/* Center column: News, several headlines rotating ZW / US / SG */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {visibility.news && (
            <div className="min-h-0 flex-1 overflow-hidden">
              <ComponentErrorBoundary name="News">
                <NewsWidget />
              </ComponentErrorBoundary>
            </div>
          )}
        </div>

        {/* Right column: Weather */}
        <div className="flex w-full sm:w-80 md:w-[24%] shrink-0 flex-col gap-4 overflow-hidden">
          {visibility.weather && (
            <div className="shrink-0">
              <ComponentErrorBoundary name="Weather">
                <WeatherWidget />
              </ComponentErrorBoundary>
            </div>
          )}
        </div>
      </div>

      {/* Bottom bar: stocks and exchange rates */}
      <div className="mt-4 flex shrink-0 items-stretch gap-6">
        {/* Stocks and rates */}
        <div className="min-w-0 flex-1">
          {(visibility.stocks || visibility.rates) && (
            <div className="panel flex h-full flex-wrap items-center gap-5 px-6 py-4">
              {visibility.stocks && (
                <ComponentErrorBoundary name="Stocks">
                  <StockTickerWidget />
                </ComponentErrorBoundary>
              )}
              {visibility.stocks && visibility.rates && (
                <div className="h-6 w-px bg-white/20" />
              )}
              {visibility.rates && (
                <ComponentErrorBoundary name="Rates">
                  <ExchangeRatesWidget />
                </ComponentErrorBoundary>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
