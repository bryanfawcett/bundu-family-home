/**
 * The glyphs @bundu/ui's Icon set does not have yet, drawn to its rules: a
 * 24px grid, stroke only, 1.75 weight, round caps and joins (the cloud
 * shapes follow the ISC-licensed Lucide set, which the registry uses for
 * its UI icons). Upstream: one entry each in the registry's site-icons.ts.
 * Sun, moon and cloud are in @bundu/ui already (its `Icon`).
 */
const CLOUD_BASE = "M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24";

export const WEATHER_PATHS = {
  "cloud-sun":
    "M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.95 12.65a4 4 0 0 0-5.93-4.13M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z",
  rain: `${CLOUD_BASE}M16 14v6M8 14v6M12 16v6`,
  storm:
    "M6 16.33A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.97M13 12l-3 5h4l-3 5",
  fog: `${CLOUD_BASE}M16 17H7M17 21H9`,
  snow: `${CLOUD_BASE}M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01`,
  wind: "M12.8 19.6A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2",
  sunrise:
    "M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0",
  sunset:
    "M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M16 6l-4 4-4-4M16 18a4 4 0 0 0-8 0",
  "trend-up": "M22 7l-8.5 8.5-5-5L2 17M16 7h6v6",
  "trend-down": "M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6",
  "trend-flat": "M3 12h18M16 7l5 5-5 5",
  maximize:
    "M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3",
  locate: "M2 12h3M19 12h3M12 2v3M12 19v3M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
} as const;

export type WeatherIconName = keyof typeof WEATHER_PATHS;
