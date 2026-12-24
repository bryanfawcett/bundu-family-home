/** One day of the forecast from Mukoko Weather. */
export interface WeatherDay {
  date: string;
  day: string;
  /** WMO weather code. */
  code: number;
  condition: string;
  high: number;
  low: number;
}

/** What /api/signage/weather answers. */
export interface SignageWeather {
  location: { country?: string };
  current: { temp: number; feelsLike: number; code: number; condition: string };
  daily: WeatherDay[];
}
