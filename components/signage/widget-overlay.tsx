"use client";

import { useSignageStore } from "@/lib/stores/signage-store";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherWidget } from "./widgets/weather-widget";
import { NewsWidget } from "./widgets/news-widget";
import { themeParts } from "@/components/themes/theme-parts";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

export function WidgetOverlay({ tvApp = false }: { tvApp?: boolean }) {
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const { UnderClock, Picture } = themeParts(useSignageStore((s) => s.theme));
  const picture = Picture && (
    <div className="min-h-0 flex-1 max-md:portrait:hidden">
      <ComponentErrorBoundary name="Theme">
        <Picture />
      </ComponentErrorBoundary>
    </div>
  );

  return (
    // Some TVs cut off the outer 5% of the picture. An upright phone has room
    // for one column, which scrolls, with space below for the buttons.
    <div
      className={`pointer-events-none absolute inset-0 z-10 flex flex-col overflow-hidden max-md:portrait:pointer-events-auto max-md:portrait:overflow-y-auto max-md:portrait:pb-28 ${tvApp ? "px-16 py-9" : "p-8"}`}
    >
      {/* Three-column layout */}
      <div className="flex min-h-0 flex-1 gap-6 max-md:portrait:flex-none max-md:portrait:flex-col">
        {/* Left column: clock and date, then whatever the theme puts below. */}
        <div className="flex w-full sm:w-96 md:w-[28%] shrink-0 flex-col gap-4 overflow-hidden max-md:portrait:w-full">
          <div className="shrink-0">
            {visibility.clock && (
              <ComponentErrorBoundary name="Clock">
                <ClockWidget />
              </ComponentErrorBoundary>
            )}
          </div>
          {UnderClock && (
            // Room at the sides, or the focus ring gets cut off.
            <div className="-mx-1 min-h-0 flex-1 p-1">
              <ComponentErrorBoundary name="Theme">
                <UnderClock />
              </ComponentErrorBoundary>
            </div>
          )}
        </div>

        {/* Center column: News, several headlines rotating ZW / US / SG */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden max-md:portrait:order-last max-md:portrait:flex-none">
          {!visibility.news && picture}
          {visibility.news && (
            <div className="min-h-0 flex-1 overflow-hidden">
              <ComponentErrorBoundary name="News">
                <NewsWidget />
              </ComponentErrorBoundary>
            </div>
          )}
        </div>

        {/* Right column: Weather */}
        <div className="flex w-full sm:w-80 md:w-[24%] shrink-0 flex-col gap-4 overflow-hidden max-md:portrait:w-full">
          {visibility.weather && (
            <div className="shrink-0">
              <ComponentErrorBoundary name="Weather">
                <WeatherWidget />
              </ComponentErrorBoundary>
            </div>
          )}
          {visibility.news && picture}
        </div>
      </div>
    </div>
  );
}
