import { env } from "cloudflare:workers";
import type { SignageWeather } from "@/lib/weather-api";
import { countryOfTimeZone } from "./guess-place";

/** A display can wait for its weather, but not for ever. */
const TIMEOUT_MS = 6_000;

/** WMO weather codes in the words that Mukoko Weather uses. */
const CONDITIONS: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};
const condition = (code: number) => CONDITIONS[code] ?? "Unknown";

async function ask(path: string, query: Record<string, string>) {
  // The binding decides where this goes; the host is never looked up. Nothing
  // of the device's request is passed on, so its address stays here.
  const response = await env.WEATHER_API.fetch(
    new Request(
      `https://weather-api/v1/${path}?${new URLSearchParams(query)}`,
      {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    ),
  );
  if (!response.ok) throw new Error(`Mukoko Weather: ${response.status}`);
  return response;
}

interface Point {
  lat: number;
  lon: number;
}
const at = ({ lat, lon }: Point) => ({ lat: String(lat), lon: String(lon) });

interface WeatherAnswer {
  timezone?: string;
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
  };
  daily: {
    /** Days on the calendar of the place itself, today first. */
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
}

const weekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

/** The weather at a point. Throws when there is no real forecast to show. */
export async function weatherAt(point: Point): Promise<SignageWeather> {
  const response = await ask("weather", at(point));
  // With no forecast to be had, it answers with what the season is usually like.
  if (response.headers.get("X-Weather-Provider") === "fallback") {
    throw new Error("Mukoko Weather has no forecast now");
  }
  const { timezone, current, daily }: WeatherAnswer = await response.json();
  return {
    location: { country: timezone && countryOfTimeZone(timezone) },
    current: {
      temp: Math.round(current.temperature_2m),
      feelsLike: Math.round(current.apparent_temperature),
      code: current.weather_code,
      condition: condition(current.weather_code),
    },
    daily: daily.time.map((date, i) => ({
      date,
      day: i === 0 ? "Today" : weekday.format(new Date(date)),
      code: daily.weather_code[i],
      condition: condition(daily.weather_code[i]),
      high: Math.round(daily.temperature_2m_max[i]),
      low: Math.round(daily.temperature_2m_min[i]),
    })),
  };
}

interface PlaceAnswer extends Point {
  name: string;
  province?: string;
  country?: string;
  source: string;
  /** Only on a point that had to be named. */
  nominatimAddress?: {
    suburb?: string;
    cityDistrict?: string;
    city?: string;
    county?: string;
    state?: string;
  };
}

/** The suburb or town at a point, or null when it has no name there. */
export async function nameOfPlace(point: Point): Promise<string | null> {
  // Without autoCreate it answers with the nearest city it knows, which can be
  // over a border. With it, it names the point itself, and stores nothing.
  const response = await ask("geo", { ...at(point), autoCreate: "true" });
  const { nearest }: { nearest?: PlaceAnswer } = await response.json();
  const address = nearest?.nominatimAddress;
  if (!address) return nearest?.name ?? null;
  // Its own name for the point can be a street or somebody's building.
  return (
    address.suburb ??
    address.cityDistrict ??
    address.city ??
    address.county ??
    address.state ??
    null
  );
}

const countryNames = new Intl.DisplayNames("en", { type: "region" });

/** Towns by name. It has shops and schools too, which this leaves out. */
export async function searchTowns(words: string) {
  const response = await ask("search", { q: words, limit: "10" });
  const { locations }: { locations: PlaceAnswer[] } = await response.json();
  return locations
    .filter(({ source, country }) => source !== "places" && country)
    .map(({ name, province, country, lat, lon }) => ({
      name: [...new Set([name, province, countryNames.of(country!)])]
        .filter(Boolean)
        .join(", "),
      lat,
      lon,
    }));
}
