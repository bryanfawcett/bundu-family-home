import { siteConfig } from "@/lib/data/site";

/** One day from the Mukoko Weather embed API (weather.mukoko.com/embed). */
export interface WeatherDay {
  date: string;
  day: string;
  /** WMO weather code. */
  code: number;
  condition: string;
  high: number;
  low: number;
}

export interface SignageWeather {
  location: { name: string; country?: string };
  current: { temp: number; feelsLike: number; code: number; condition: string };
  daily: WeatherDay[];
}

/**
 * The public JSON endpoint behind the weather widgets. The display draws the
 * forecast itself: the iframe widget also carries the weather site's own menu
 * and footer, which covered the forecast.
 */
export function buildWeatherApiUrl(location: {
  lat: number;
  lon: number;
}): string {
  const params = new URLSearchParams({
    lat: String(location.lat),
    lon: String(location.lon),
  });
  return `${siteConfig.links.weatherApi}?${params.toString()}`;
}
