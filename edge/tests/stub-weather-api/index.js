// The stand-in answers like mukoko-weather-api: /health, /v1/weather (the
// full WeatherData, Tomorrow.io-style UTC instants), /v1/forecast (the
// daily contract) and /v1/air-quality. A test flips it with `?mode=` on
// its own control path, so the BFF's fallback and timeout are exercised
// for real (the chaos test):
//   ok      normal answers
//   fail    every route answers 503
//   slow    every route answers after 8 s (past the BFF's 5 s timeout)
//   garbage every route answers 200 with HTML
//   offset  as ok, and /v1/weather carries utc_offset_seconds (UTC+3)
let mode = "ok";
let last = null;

const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
const HOUR = 3_600_000;

function weather() {
  const now = Date.now();
  const hour = Math.floor(now / HOUR) * HOUR;
  // Harare's day (UTC+2) starts at 22:00Z the evening before.
  const dayStart =
    Math.floor((now + 2 * HOUR) / (24 * HOUR)) * 24 * HOUR - 2 * HOUR;
  const hours = Array.from({ length: 24 }, (_, i) => hour + i * HOUR);
  const days = Array.from({ length: 7 }, (_, i) => dayStart + i * 24 * HOUR);
  const body = {
    current: {
      time: iso(now),
      temperature_2m: 27.6,
      apparent_temperature: 26.2,
      relative_humidity_2m: 31,
      weather_code: 1,
      wind_speed_10m: 12.4,
      wind_direction_10m: 140,
      uv_index: 8.26,
      is_day: 1,
    },
    hourly: {
      time: hours.map(iso),
      temperature_2m: hours.map((_, i) => 26 + (i % 6)),
      weather_code: hours.map((_, i) => [1, 2, 3, 61, 95, 0][i % 6]),
      precipitation_probability: hours.map((_, i) => (i % 6) * 10),
    },
    daily: {
      time: days.map(iso),
      temperature_2m_max: days.map((_, i) => 29 + i),
      temperature_2m_min: days.map((_, i) => 14 + i),
      // 05:41 and 18:12 in Harare: local midnight is `d`.
      sunrise: days.map((d) => iso(d + 5 * HOUR + 41 * 60_000)),
      sunset: days.map((d) => iso(d + 18 * HOUR + 12 * 60_000)),
    },
  };
  if (mode === "offset") body.utc_offset_seconds = 10_800;
  return body;
}

function forecast() {
  const now = Date.now() + 2 * HOUR;
  const codes = [1, 3, 61, 95, 0, 2];
  return {
    location: { slug: "harare", name: "Harare", lat: -17.83, lon: 31.05 },
    data: codes.map((code, i) => ({
      date: new Date(now + i * 24 * HOUR).toISOString().slice(0, 10),
      description: "stub",
      weather_code: code,
      high: 29 + i,
      low: 14 + i,
      precipitation_probability: i * 15,
    })),
    source: "open-meteo",
    fetched_at: iso(Date.now()),
    attribution: "Weather data by Open-Meteo.com (CC BY 4.0).",
  };
}

const airQuality = () => ({
  aqi: 42,
  level: "good",
  dominantPollutant: "pm2_5",
  subIndexes: { pm2_5: 42 },
  pollutants: { pm2_5: 10.1 },
  source: "open-meteo",
  fetchedAt: iso(Date.now()),
});

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/__mode") {
      mode = u.searchParams.get("mode") ?? "ok";
      return Response.json({ mode });
    }
    if (u.pathname === "/__last") return Response.json(last);
    last = {
      path: u.pathname,
      query: u.search,
      authorization: req.headers.get("authorization"),
    };
    const routes = {
      "/health": () => ({
        service: "mukoko-weather-api",
        status: "ok",
        version: "stub",
      }),
      "/v1/weather": weather,
      "/v1/forecast": forecast,
      "/v1/air-quality": airQuality,
    };
    const route = routes[u.pathname];
    if (!route) return Response.json({ detail: "Not found" }, { status: 404 });
    if (mode === "fail")
      return Response.json({ detail: "boom" }, { status: 503 });
    if (mode === "slow") await new Promise((r) => setTimeout(r, 8000));
    if (mode === "garbage")
      return new Response("<html>oops</html>", { status: 200 });
    const headers =
      u.pathname === "/v1/weather" ? { "x-weather-provider": "tomorrow" } : {};
    return Response.json(route(), { headers });
  },
};
