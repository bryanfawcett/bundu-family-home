/**
 * @jest-environment node
 */
import { env } from "cloudflare:workers";
import { NextRequest } from "next/server";
import { GET as places } from "@/app/api/signage/places/route";
import { GET as weather } from "@/app/api/signage/weather/route";

const weatherApi = env.WEATHER_API.fetch as jest.Mock;
const openStreetMap = jest.fn();
beforeEach(() => {
  weatherApi.mockReset();
  openStreetMap.mockReset();
  global.fetch = openStreetMap as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

const ask = (path: string, geo?: object) =>
  Object.assign(
    new NextRequest(`https://home.bundu.family/api/signage/${path}`, {
      headers: { Cookie: "secret=1", "CF-Connecting-IP": "203.0.113.9" },
    }),
    { geo },
  );

const FORECAST = {
  timezone: "Asia/Singapore",
  current: {
    temperature_2m: 28.5,
    apparent_temperature: 33.1,
    weather_code: 2,
  },
  daily: {
    time: ["2026-12-24", "2026-12-25"],
    weather_code: [82, 80],
    temperature_2m_max: [32.1, 30.4],
    temperature_2m_min: [24.6, 25],
  },
};

describe("GET /api/signage/weather", () => {
  it("asks Mukoko Weather for the rounded point, and nothing about the caller", async () => {
    weatherApi.mockResolvedValue(Response.json(FORECAST));
    const res = await weather(ask("weather?lat=1.43129&lon=103.78871"));
    const sent: Request = weatherApi.mock.calls[0][0];
    expect(new URL(sent.url).pathname).toBe("/v1/weather");
    expect(new URL(sent.url).search).toBe("?lat=1.43&lon=103.79");
    expect([...sent.headers]).toEqual([]);
    expect(await res.json()).toEqual({
      location: { country: "SG" },
      current: { temp: 29, feelsLike: 33, code: 2, condition: "Partly cloudy" },
      daily: [
        {
          date: "2026-12-24",
          day: "Today",
          code: 82,
          condition: "Violent rain showers",
          high: 32,
          low: 25,
        },
        {
          date: "2026-12-25",
          day: "Fri",
          code: 80,
          condition: "Slight rain showers",
          high: 30,
          low: 25,
        },
      ],
    });
  });

  it.each([
    ["fails", () => Promise.resolve(new Response(null, { status: 500 }))],
    ["is not there", () => Promise.reject(new Error("no such Worker"))],
    [
      "takes too long",
      () => Promise.reject(new DOMException("", "TimeoutError")),
    ],
    ["sends nonsense", () => Promise.resolve(new Response("<html>"))],
    [
      "has only the usual season",
      () =>
        Promise.resolve(
          Response.json(FORECAST, {
            headers: { "X-Weather-Provider": "fallback" },
          }),
        ),
    ],
  ])("answers 503 when Mukoko Weather %s", async (_what, answer) => {
    weatherApi.mockImplementation(answer);
    const res = await weather(ask("weather?lat=1&lon=2"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it.each(["weather", "weather?lat=1", "weather?lat=91&lon=0"])(
    "refuses %s",
    async (path) => {
      expect((await weather(ask(path))).status).toBe(400);
      expect(weatherApi).not.toHaveBeenCalled();
    },
  );
});

describe("GET /api/signage/places", () => {
  const MAP = [
    {
      category: "boundary",
      lat: "51.5432",
      lon: "-0.0494",
      display_name: "Hackney, Greater London, England, E9 6QW, United Kingdom",
    },
    {
      category: "amenity",
      lat: "1",
      lon: "2",
      display_name: "Hackney School, London, United Kingdom",
    },
  ];
  const HACKNEY = {
    name: "Hackney, England, United Kingdom",
    lat: 51.5432,
    lon: -0.0494,
  };

  it("finds suburbs, and leaves out schools and postcodes", async () => {
    openStreetMap.mockResolvedValue(Response.json(MAP));
    const res = await places(
      ask("places?q=Hackney", { latitude: "51.51", longitude: "-0.13" }),
    );
    expect(await res.json()).toEqual([HACKNEY]);
    // Only the region the device is in goes along.
    const sent = new URL(openStreetMap.mock.calls[0][0]);
    expect(sent.searchParams.get("viewbox")).toBe("-3,55,3,49");
  });

  it("asks Mukoko Weather when OpenStreetMap fails", async () => {
    openStreetMap.mockRejectedValue(new Error("down"));
    weatherApi.mockResolvedValue(
      Response.json({
        locations: [
          { name: "Leeds School", source: "places", lat: 1, lon: 2 },
          {
            name: "Leeds",
            province: "England",
            country: "GB",
            source: "geocoded",
            lat: 53.8,
            lon: -1.55,
          },
        ],
      }),
    );
    const res = await places(ask("places?q=Leeds"));
    expect(await res.json()).toEqual([
      { name: "Leeds, England, United Kingdom", lat: 53.8, lon: -1.55 },
    ]);
  });

  it("answers 503 when neither can look", async () => {
    openStreetMap.mockRejectedValue(new Error("down"));
    weatherApi.mockRejectedValue(new Error("down"));
    expect((await places(ask("places?q=Leeds"))).status).toBe(503);
  });

  it("names a rounded point by its suburb, never a building", async () => {
    weatherApi.mockResolvedValue(
      Response.json({
        nearest: {
          name: "Block 569A",
          nominatimAddress: { suburb: "Woodlands", city: "Singapore" },
        },
      }),
    );
    const res = await places(ask("places?lat=1.43129&lon=103.78871"));
    expect(await res.json()).toEqual({ name: "Woodlands" });
    expect(weatherApi.mock.calls[0][0].url).toContain("lat=1.43&lon=103.79");
  });

  it("refuses nothing, and a name that is too long", async () => {
    expect((await places(ask("places"))).status).toBe(400);
    const long = "a".repeat(81);
    expect((await places(ask(`places?q=${long}`))).status).toBe(400);
  });
});
