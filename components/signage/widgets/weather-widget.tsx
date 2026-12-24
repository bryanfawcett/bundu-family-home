"use client";

import { createElement } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  MapPin,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useLight } from "@/lib/hooks/use-light";
import { useSignageWeather } from "@/lib/hooks/use-signage-data";

const FORECAST_DAYS = 5;
/** When news needs some of the column. */
const FORECAST_DAYS_SHORT = 2;

/** Icon for a WMO weather code. */
function weatherIcon(code: number, night: boolean): LucideIcon {
  if (code <= 1) return night ? Moon : Sun;
  if (code === 2) return night ? CloudMoon : CloudSun;
  if (code === 3) return Cloud;
  if (code <= 48) return CloudFog;
  if (code <= 57) return CloudDrizzle;
  if (code <= 67) return CloudRain;
  if (code <= 77) return CloudSnow;
  if (code <= 82) return CloudRain;
  if (code <= 86) return CloudSnow;
  return CloudLightning;
}

export function WeatherIcon({
  code,
  night = false,
  className,
  label,
}: {
  code: number;
  /** The sun is down, so a clear sky shows the moon. */
  night?: boolean;
  className: string;
  label?: string;
}) {
  return createElement(weatherIcon(code, night), {
    className,
    "aria-label": label,
  });
}

/** Only what it is like now, for a screen with little room. */
export function WeatherNow() {
  const weatherLocation = useSignageStore((s) => s.weatherLocation);
  const { data } = useSignageWeather(weatherLocation);
  const night = useLight() === "night";
  if (!weatherLocation || !data) return null;
  return (
    <section
      aria-label={`${weatherLocation.name} weather now`}
      className="flex max-w-40 flex-col items-end rounded-xl bg-display-panel px-3 py-[7px] text-white drop-shadow-lg"
    >
      <div className="flex items-center gap-2">
        <WeatherIcon
          code={data.current.code}
          night={night}
          className="h-8 w-8 shrink-0"
          label={data.current.condition}
        />
        <span className="text-4xl font-light">
          {Math.round(data.current.temp)}°
        </span>
      </div>
      <p className="max-w-full truncate text-base font-medium text-white/80">
        {weatherLocation.name}
      </p>
    </section>
  );
}

function WeatherMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-xl bg-display-panel p-6 backdrop-blur-md drop-shadow-lg">
      <div className="flex items-center gap-4 text-display-muted">
        <MapPin className="h-8 w-8" />
        <div>
          <div className="text-2xl font-medium text-white/80">{title}</div>
          <div className="text-xl">{detail}</div>
        </div>
      </div>
    </div>
  );
}

export function WeatherWidget({
  short = false,
  tvApp = false,
}: {
  short?: boolean;
  tvApp?: boolean;
}) {
  const weatherLocation = useSignageStore((s) => s.weatherLocation);
  const { data, isError } = useSignageWeather(weatherLocation);
  const night = useLight() === "night";

  if (!weatherLocation) {
    return (
      <WeatherMessage
        title="Location not set"
        detail="Press S to open settings"
      />
    );
  }

  if (!data) {
    return (
      <WeatherMessage
        title={weatherLocation.name}
        detail={isError ? "Weather is not available" : "Loading weather"}
      />
    );
  }

  // An upright tablet has this above the campfire, which needs the height.
  const upright = tvApp ? "" : "md:portrait:nth-[n+3]:hidden";

  return (
    <section
      aria-label={`${weatherLocation.name} weather`}
      className="rounded-xl bg-display-panel p-6 text-white/80 backdrop-blur-md drop-shadow-lg"
    >
      <h2 className="truncate text-lg font-semibold">{weatherLocation.name}</h2>
      <div className="mt-2 flex items-center gap-4">
        <WeatherIcon
          code={data.current.code}
          night={night}
          className="h-12 w-12 shrink-0"
        />
        <div className="text-5xl font-light text-white">
          {Math.round(data.current.temp)}°
        </div>
      </div>
      <p className="mt-2 text-base">{data.current.condition}</p>
      <ul className="mt-4 divide-y divide-white/10">
        {data.daily
          .slice(0, short ? FORECAST_DAYS_SHORT : FORECAST_DAYS)
          .map((day) => {
            return (
              <li
                key={day.date}
                className={`flex items-center gap-3 py-2 ${upright}`}
              >
                <span className="w-14 text-base font-medium">{day.day}</span>
                <WeatherIcon
                  code={day.code}
                  className="h-6 w-6 shrink-0"
                  label={day.condition}
                />
                <span className="ml-auto text-base font-semibold">
                  {Math.round(day.high)}°
                  <span className="ml-2 font-normal text-display-muted">
                    {Math.round(day.low)}°
                  </span>
                </span>
              </li>
            );
          })}
      </ul>
      {(weatherLocation.source === "ip" ||
        weatherLocation.source === "fallback") && (
        <p className="mt-2 text-sm">
          Not where you are? Choose your place in Settings.
        </p>
      )}
      <p className="mt-2 text-xs text-display-muted">weather.mukoko.com</p>
    </section>
  );
}
