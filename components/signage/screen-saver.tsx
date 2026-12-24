"use client";

import { useSyncExternalStore } from "react";
import { format } from "date-fns";
import { WeatherIcon } from "@/components/signage/widgets/weather-widget";
import { themeParts } from "@/components/themes/theme-parts";
import { useLight } from "@/lib/hooks/use-light";
import { useSignageWeather } from "@/lib/hooks/use-signage-data";
import { clockPlace, saverScene } from "@/lib/signage/screen-saver";
import { useSignageStore } from "@/lib/stores/signage-store";
import { DEFAULT_THEME } from "@/lib/themes";
import { cn } from "@/lib/utils";

const currentMinute = () => Math.floor(Date.now() / 60_000);

function everySecond(onChange: () => void) {
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
}

/** The theme's scenery with nothing in front but a small, moving clock. */
export function ScreenSaver() {
  const theme = useSignageStore((s) => s.theme);
  const clockFormat = useSignageStore((s) => s.clockFormat);
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const location = useSignageStore((s) => s.weatherLocation);
  const { data: weather } = useSignageWeather(
    visibility.weather ? location : null,
  );
  // The server doesn't know this device's time zone, so it leaves the clock out.
  const minute = useSyncExternalStore(everySecond, currentMinute, () => null);
  const now = minute === null ? null : new Date(minute * 60_000);

  const light = useLight();
  const scene = saverScene(theme);
  const { Backdrop, Picture } = themeParts(scene);

  return (
    <div
      data-theme={scene}
      data-light={light ?? undefined}
      data-testid="screen-saver"
      className="relative h-full w-full cursor-none overflow-hidden"
    >
      <Backdrop />
      {/* The baobab with its ornaments belongs to those who chose Christmas. */}
      {theme !== DEFAULT_THEME && Picture && (
        <div className="pointer-events-none absolute inset-x-[28%] bottom-[14%] top-[20%] max-md:portrait:inset-x-[5%]">
          <Picture />
        </div>
      )}
      {now && visibility.clock && (
        <div
          className={cn(
            "absolute rounded-[2vmin] bg-display-panel px-[3vmin] py-[2vmin] text-stone-50",
            clockPlace(now),
          )}
        >
          <p className="flex items-baseline gap-[1.5vmin] whitespace-nowrap text-[11vmin] font-light leading-none tabular-nums">
            {format(now, clockFormat === "12h" ? "h:mm" : "HH:mm")}
            {clockFormat === "12h" && (
              <span className="text-[4vmin] font-medium text-display-muted">
                {format(now, "a")}
              </span>
            )}
          </p>
          <p className="mt-[1.5vmin] text-[3.2vmin] leading-snug">
            {format(now, "EEEE, MMMM d")}
          </p>
          {weather && location && (
            <div className="mt-[1.8vmin] border-t border-white/15 pt-[1.8vmin] leading-snug">
              <p className="flex items-center gap-[1.5vmin] text-[3.2vmin]">
                <WeatherIcon
                  code={weather.current.code}
                  night={light === "night"}
                  className="size-[5vmin] shrink-0"
                />
                <span className="text-[4.4vmin]">
                  {Math.round(weather.current.temp)}°
                </span>
                {weather.current.condition}
              </p>
              <p className="mt-[0.5vmin] max-w-[50vmin] truncate text-[2.8vmin] text-display-muted">
                {location.name}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
