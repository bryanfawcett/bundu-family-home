"use client";

import { createElement } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  MapPin,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useSignageWeather } from "@/lib/hooks/use-signage-data";

const FORECAST_DAYS = 5;

/** Icon for a WMO weather code. */
function weatherIcon(code: number): LucideIcon {
  if (code <= 1) return Sun;
  if (code === 2) return CloudSun;
  if (code === 3) return Cloud;
  if (code <= 48) return CloudFog;
  if (code <= 57) return CloudDrizzle;
  if (code <= 67) return CloudRain;
  if (code <= 77) return CloudSnow;
  if (code <= 82) return CloudRain;
  if (code <= 86) return CloudSnow;
  return CloudLightning;
}

function WeatherIcon({
  code,
  className,
  label,
}: {
  code: number;
  className: string;
  label?: string;
}) {
  return createElement(weatherIcon(code), { className, "aria-label": label });
}

function WeatherMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="panel p-6">
      <div className="flex items-center gap-4 text-muted-foreground">
        <MapPin className="h-8 w-8" />
        <div>
          <div className="text-2xl font-medium text-foreground">{title}</div>
          <div className="text-xl">{detail}</div>
        </div>
      </div>
    </div>
  );
}

export function WeatherWidget() {
  const weatherLocation = useSignageStore((s) => s.weatherLocation);
  const { data, isError } = useSignageWeather(weatherLocation);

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

  return (
    <section
      aria-label={`${weatherLocation.name} weather`}
      className="panel p-6"
    >
      <h2 className="truncate text-2xl">{weatherLocation.name}</h2>
      <div className="mt-2 flex items-center gap-4">
        <WeatherIcon code={data.current.code} className="h-12 w-12 shrink-0" />
        <div className="font-display text-6xl text-foreground">
          {Math.round(data.current.temp)}°
        </div>
      </div>
      <p className="mt-2 text-base">{data.current.condition}</p>
      <ul className="mt-4 divide-y divide-border">
        {data.daily.slice(0, FORECAST_DAYS).map((day) => {
          return (
            <li key={day.date} className="flex items-center gap-3 py-2">
              <span className="w-14 text-base font-medium">{day.day}</span>
              <WeatherIcon
                code={day.code}
                className="h-6 w-6 shrink-0"
                label={day.condition}
              />
              <span className="ml-auto text-base font-semibold">
                {Math.round(day.high)}°
                <span className="ml-2 font-normal text-muted-foreground">
                  {Math.round(day.low)}°
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">weather.mukoko.com</p>
    </section>
  );
}
