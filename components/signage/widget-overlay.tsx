"use client";

import { useSignageStore } from "@/lib/stores/signage-store";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherWidget } from "./widgets/weather-widget";
import { NewsWidget } from "./widgets/news-widget";
import { CampfireWidget } from "./widgets/campfire-widget";
import { themeParts } from "@/components/themes/theme-parts";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

export function WidgetOverlay({ tvApp = false }: { tvApp?: boolean }) {
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const { UnderClock, Picture, pictureUnderClock, plain } = themeParts(
    useSignageStore((s) => s.theme),
  );
  const picture = Picture && (
    <div className="min-h-0 flex-1 max-md:portrait:hidden">
      <ComponentErrorBoundary name="Theme">
        <Picture />
      </ComponentErrorBoundary>
    </div>
  );
  const pictureAtLeft = pictureUnderClock && visibility.messages;

  return (
    // Some TVs cut off the outer 5% of the picture. An upright phone has room
    // for one column, which scrolls, with space below for the buttons.
    <div
      className={`pointer-events-none absolute inset-0 z-10 flex gap-6 overflow-hidden max-md:portrait:pointer-events-auto max-md:portrait:flex-col max-md:portrait:overflow-y-auto max-md:portrait:pb-40 ${tvApp ? "px-16 py-9" : "p-8 max-md:pb-24"}`}
    >
      {/* Left: clock and date, then whatever the theme puts below. */}
      <div className="flex w-[28%] shrink-0 flex-col gap-4 overflow-hidden max-md:portrait:w-full">
        <div className="shrink-0">
          {visibility.clock && (
            <ComponentErrorBoundary name="Clock">
              <ClockWidget />
            </ComponentErrorBoundary>
          )}
        </div>
        {UnderClock && (
          // Room at the sides, or the focus ring gets cut off.
          <div
            className={`-mx-1 min-h-0 flex-1 p-1 ${pictureUnderClock ? "md:hidden landscape:hidden" : ""}`}
          >
            <ComponentErrorBoundary name="Theme">
              <UnderClock />
            </ComponentErrorBoundary>
          </div>
        )}
        {pictureAtLeft && picture}
      </div>

      {/* Middle: the family's campfire, over the theme's scene */}
      <div
        className={`flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden max-md:portrait:flex-none ${visibility.messages ? "" : "max-md:portrait:hidden"}`}
      >
        {visibility.messages && (
          <div
            className={`max-md:portrait:h-96 max-md:portrait:flex-none ${
              plain
                ? // Room below for the buttons that a key press brings up.
                  "min-h-0 flex-1 pb-16 max-md:portrait:pb-0"
                : "h-[62%] min-h-[min(20rem,100%-4rem)] shrink-0"
            }`}
          >
            <ComponentErrorBoundary name="Campfire">
              <CampfireWidget />
            </ComponentErrorBoundary>
          </div>
        )}
        {!pictureAtLeft && picture}
      </div>

      {/* Right: weather, and news below it */}
      <div className="flex w-[24%] min-w-52 shrink-0 flex-col gap-4 overflow-hidden max-md:portrait:w-full">
        {visibility.weather && (
          <div className="shrink-0">
            <ComponentErrorBoundary name="Weather">
              <WeatherWidget short={visibility.news} />
            </ComponentErrorBoundary>
          </div>
        )}
        {visibility.news && (
          // Too little room for one headline shows nothing.
          <div className="min-h-0 flex-1 overflow-hidden [container-type:size] max-md:portrait:flex-none max-md:portrait:[container-type:normal]">
            <div className="h-full [@container(max-height:9rem)]:hidden">
              <ComponentErrorBoundary name="News">
                <NewsWidget />
              </ComponentErrorBoundary>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
