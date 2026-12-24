"use client";

import { useSignageStore } from "@/lib/stores/signage-store";
import { ClockWidget } from "./widgets/clock-widget";
import { WeatherNow, WeatherWidget } from "./widgets/weather-widget";
import { NewsWidget } from "./widgets/news-widget";
import { CampfireWidget } from "./widgets/campfire-widget";
import { themeParts } from "@/components/themes/theme-parts";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

export function WidgetOverlay({ tvApp = false }: { tvApp?: boolean }) {
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const { UnderClock, Picture, pictureUnderClock, plain } = themeParts(
    useSignageStore((s) => s.theme),
  );
  // A TV has three columns. So has a browser that is wider than tall, with
  // more of it for the campfire. Upright, the clock and weather share the top
  // and the campfire is right below; only a phone scrolls on to the rest.
  const web = (classes: string) => (tvApp ? "" : classes);
  const picture = Picture && (
    <div
      className={`min-h-0 flex-1 ${web("max-md:portrait:hidden portrait:order-5 portrait:min-h-40 portrait:flex-none [@media(max-height:30rem)]:hidden")}`}
    >
      <ComponentErrorBoundary name="Theme">
        <Picture />
      </ComponentErrorBoundary>
    </div>
  );
  const pictureAtLeft = pictureUnderClock && visibility.messages;

  return (
    // Some TVs cut off the outer 5% of the picture.
    <div
      className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${
        tvApp
          ? "flex gap-6 px-16 py-9"
          : "flex gap-5 p-6 pt-[82px] max-md:gap-3.5 max-md:p-3.5 max-md:pb-[calc(105px+env(safe-area-inset-bottom))] max-md:pt-[calc(70px+env(safe-area-inset-top))] portrait:grid portrait:grid-cols-[1fr_auto] portrait:content-start max-md:portrait:pointer-events-auto max-md:portrait:overflow-y-auto md:portrait:grid-rows-[auto_1fr_auto] md:portrait:pb-24 [@media(max-height:30rem)]:gap-3.5 [@media(max-height:30rem)]:pt-3.5"
      }`}
    >
      {/* Left: clock and date, then whatever the theme puts below. */}
      <div
        className={`flex shrink-0 flex-col gap-4 overflow-hidden ${
          tvApp ? "w-[28%]" : "w-[26%] max-w-sm portrait:contents"
        }`}
      >
        <div
          className={`shrink-0 ${web("portrait:order-1 portrait:min-w-0 md:portrait:max-w-md")}`}
        >
          {visibility.clock && (
            <ComponentErrorBoundary name="Clock">
              <ClockWidget />
            </ComponentErrorBoundary>
          )}
        </div>
        {UnderClock && (
          // Room at the sides, or the focus ring gets cut off.
          <div
            className={`-mx-1 min-h-0 flex-1 p-1 ${web("portrait:order-4 max-md:portrait:col-span-2 md:portrait:h-60 [@media(max-height:30rem)]:hidden")} ${pictureUnderClock ? "md:hidden landscape:hidden" : ""}`}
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
        className={`flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden ${web("portrait:contents")}`}
      >
        {visibility.messages && (
          <div
            className={
              tvApp
                ? plain
                  ? // Room below for the buttons that a key press brings up.
                    "min-h-0 flex-1 pb-16"
                  : "h-[62%] min-h-[min(20rem,100%-4rem)] shrink-0"
                : `portrait:order-3 portrait:col-span-2 portrait:h-auto portrait:min-h-0 portrait:pb-0 max-md:portrait:h-[calc(100dvh-20.5rem)] max-md:portrait:min-h-72 ${
                    plain
                      ? "min-h-0 flex-1 md:pb-16 [@media(max-height:30rem)]:pb-0"
                      : "h-[68%] shrink-0 max-md:h-full [@media(max-height:30rem)]:h-full"
                  }`
            }
          >
            <ComponentErrorBoundary name="Campfire">
              <CampfireWidget tvApp={tvApp} />
            </ComponentErrorBoundary>
          </div>
        )}
        {!pictureAtLeft && picture}
      </div>

      {/* Right: weather, and news below it */}
      <div
        className={`flex shrink-0 flex-col gap-4 overflow-hidden ${
          tvApp
            ? "w-[24%] min-w-52"
            : "w-[21%] min-w-52 max-w-xs portrait:contents [@media(max-height:30rem)]:w-auto [@media(max-height:30rem)]:min-w-0"
        }`}
      >
        {visibility.weather && !tvApp && (
          <div className="hidden max-md:portrait:order-2 max-md:portrait:block [@media(max-height:30rem)]:block">
            <ComponentErrorBoundary name="Weather">
              <WeatherNow />
            </ComponentErrorBoundary>
          </div>
        )}
        {visibility.weather && (
          <div
            className={`shrink-0 ${web("md:portrait:order-2 md:portrait:w-60 max-md:portrait:order-6 max-md:portrait:col-span-2 [@media(max-height:30rem)]:hidden")}`}
          >
            <ComponentErrorBoundary name="Weather">
              <WeatherWidget short={visibility.news} tvApp={tvApp} />
            </ComponentErrorBoundary>
          </div>
        )}
        {visibility.news && (
          // Too little room for one headline shows nothing.
          <div
            className={`min-h-0 flex-1 overflow-hidden [container-type:size] ${web("portrait:order-7 portrait:col-span-2 portrait:flex-none md:portrait:h-48 max-md:portrait:[container-type:normal] [@media(max-height:30rem)]:hidden")}`}
          >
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
