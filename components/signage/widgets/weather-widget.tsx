'use client';

import {
  Sun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  CloudDrizzle,
  Droplets,
  Wind,
  MapPin,
  Umbrella,
  Leaf,
  Flower2,
} from 'lucide-react';
import { useForecast } from '@/lib/hooks/use-signage-data';
import { useSignageStore } from '@/lib/stores/signage-store';

function getWeatherIcon(icon: string, size: string = 'h-10 w-10') {
  const code = icon.substring(0, 2);
  const iconClass = `${size} text-white/90`;

  switch (code) {
    case '01': return <Sun className={iconClass} />;
    case '02': return <Sun className={iconClass} />;
    case '03': return <Cloud className={iconClass} />;
    case '04': return <Cloud className={iconClass} />;
    case '09': return <CloudDrizzle className={iconClass} />;
    case '10': return <CloudRain className={iconClass} />;
    case '11': return <CloudLightning className={iconClass} />;
    case '13': return <CloudSnow className={iconClass} />;
    case '50': return <CloudFog className={iconClass} />;
    default: return <Sun className={iconClass} />;
  }
}

export function WeatherWidget() {
  const weatherLocation = useSignageStore((s) => s.weatherLocation);

  // Use stored location only (no browser geolocation popup)
  const lat = weatherLocation?.lat ?? null;
  const lon = weatherLocation?.lon ?? null;
  const { data: forecast } = useForecast(lat, lon);

  // If no location set, show setup message
  if (!weatherLocation) {
    return (
      <div className="rounded-xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
        <div className="flex items-center gap-4 text-white/60">
          <MapPin className="h-8 w-8" />
          <div>
            <div className="text-2xl font-medium text-white/80">Location not set</div>
            <div className="text-xl">Press S to open settings</div>
          </div>
        </div>
      </div>
    );
  }

  if (!forecast) {
    return null;
  }

  const { current, periods, rainAlert, airQuality, pollen } = forecast;

  return (
    <div className="rounded-xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
      {/* Current conditions */}
      <div className="flex items-center gap-6">
        {getWeatherIcon(current.icon, 'h-24 w-24')}
        <div>
          <div className="text-8xl font-medium leading-none text-white">{current.temp}°</div>
          <div className="mt-2 text-2xl font-medium capitalize text-white/60">{current.description || current.condition}</div>
        </div>
        <div className="ml-auto text-right text-2xl font-semibold text-white/40">
          <div>H: {current.tempMax}°</div>
          <div>L: {current.tempMin}°</div>
        </div>
      </div>

      {/* Rain alert */}
      {rainAlert && (
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-blue-500/20 px-4 py-3 text-xl font-semibold text-blue-300">
          <Umbrella className="h-6 w-6 shrink-0" />
          {rainAlert}
        </div>
      )}

      {/* Morning / Afternoon / Night */}
      {periods.length > 0 && (
        <div className="mt-4 flex gap-4">
          {periods.map((period) => (
            <div
              key={period.label}
              className="flex flex-1 flex-col items-center rounded-lg bg-white/5 py-3"
            >
              <span className="text-lg font-bold uppercase tracking-wider text-white/50">
                {period.label}
              </span>
              <div className="my-2">
                {getWeatherIcon(period.icon, 'h-12 w-12')}
              </div>
              <span className="text-2xl font-bold text-white/80">{period.temp}°</span>
              {period.pop > 0 && (
                <span className="flex items-center gap-1 text-lg font-semibold text-blue-300">
                  <Droplets className="h-4 w-4" />
                  {period.pop}%
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Location, humidity, wind, air quality */}
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xl font-semibold text-white/50">
        <span className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          {current.location}
        </span>
        <span className="flex items-center gap-2">
          <Droplets className="h-5 w-5" />
          {current.humidity}%
        </span>
        <span className="flex items-center gap-2">
          <Wind className="h-5 w-5" />
          {current.windSpeed} km/h
        </span>
        {airQuality && (
          <span className={`flex items-center gap-2 ${
            airQuality.aqi <= 2 ? 'text-emerald-400' :
            airQuality.aqi === 3 ? 'text-amber-400' :
            'text-red-400'
          }`}>
            <Leaf className="h-5 w-5" />
            Air: {airQuality.label}
          </span>
        )}
        {pollen && (pollen.grass.level > 0 || pollen.tree.level > 0 || pollen.weed.level > 0) && (
          <span className={`flex items-center gap-2 ${
            Math.max(pollen.grass.level, pollen.tree.level, pollen.weed.level) <= 1 ? 'text-emerald-400' :
            Math.max(pollen.grass.level, pollen.tree.level, pollen.weed.level) <= 2 ? 'text-lime-400' :
            Math.max(pollen.grass.level, pollen.tree.level, pollen.weed.level) <= 3 ? 'text-amber-400' :
            'text-red-400'
          }`}>
            <Flower2 className="h-5 w-5" />
            Pollen: {[
              pollen.grass.level > 0 && `Grass ${pollen.grass.label}`,
              pollen.tree.level > 0 && `Tree ${pollen.tree.label}`,
              pollen.weed.level > 0 && `Weed ${pollen.weed.label}`,
            ].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}
