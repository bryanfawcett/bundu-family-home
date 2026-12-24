"use client";

import { useSignageStore } from "@/lib/stores/signage-store";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherWidget } from "./widgets/weather-widget";
import { NewsWidget } from "./widgets/news-widget";
import { CampfireWidget } from "./widgets/campfire-widget";
import { THEME_PARTS } from "@/components/themes/theme-parts";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

export function WidgetOverlay({ tvApp = false }: { tvApp?: boolean }) {
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const { UnderClock, Picture } = THEME_PARTS[useSignageStore((s) => s.theme)];
  const picture = Picture && (
    <div className="min-h-0 flex-1 max-md:portrait:hidden">
      <ComponentErrorBoundary name="Theme">
        <Picture />
      </ComponentErrorBoundary>
    </div>
  );

  // The fire is in the middle, unless something else is.
  const fireInMiddle = !picture && !visibility.news;

  return (
    // Some TVs cut off the outer 5% of the picture.
    <div
      className={`pointer-events-none absolute inset-0 z-10 flex flex-col overflow-hidden ${tvApp ? "px-16 py-9" : "p-8"}`}
    >
      {/* Three-column layout */}
      <div className="flex min-h-0 flex-1 gap-6">
        {/* Left column: clock and date, then whatever the theme puts below. */}
        <div className="flex w-full sm:w-96 md:w-[28%] shrink-0 flex-col gap-4 overflow-hidden">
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

        {/* Center column: the campfire, news or the theme's picture */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {!visibility.news && picture}
          {visibility.messages && fireInMiddle && (
            // Room below for the buttons that a key press brings up.
            <div className="min-h-0 flex-1 pb-16 max-md:hidden">
              <ComponentErrorBoundary name="Campfire">
                <CampfireWidget />
              </ComponentErrorBoundary>
            </div>
          )}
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
          {visibility.news && picture}
        </div>
      </div>

      {visibility.messages && (
        <div
          className={`shrink-0 pb-16 pt-6 ${fireInMiddle ? "md:hidden" : ""}`}
        >
          <ComponentErrorBoundary name="Campfire">
            <CampfireWidget wide />
          </ComponentErrorBoundary>
        </div>
      )}
    </div>
  );
}
