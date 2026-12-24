import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WeatherWidget } from "@/components/signage/widgets/weather-widget";
import { StockTickerWidget } from "@/components/signage/widgets/stock-ticker-widget";
import { useSignageStore } from "@/lib/stores/signage-store";

function weather(country: string) {
  return {
    location: { name: "Test", country },
    current: { temp: 20.4, feelsLike: 21, code: 2, condition: "Partly cloudy" },
    daily: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${24 + i}`,
      day: `Day${i}`,
      code: 95,
      condition: "Thunderstorm",
      high: 26,
      low: 16,
    })),
  };
}

function mockFetch(country: string, weatherOk = true) {
  global.fetch = jest.fn(async (input: unknown) => {
    const { hostname, pathname } = new URL(String(input), "http://localhost");
    if (hostname === "weather.mukoko.com")
      return { ok: weatherOk, json: async () => weather(country) };
    if (pathname.endsWith("/stocks"))
      return {
        ok: true,
        json: async () => ({
          stocks: [{ symbol: "AAPL", price: 100, change: 1, changePercent: 1 }],
        }),
      };
    return {
      ok: true,
      json: async () => ({
        rates: [{ pair: "SGD/USD", label: "SGD/USD", rate: 0.8 }],
      }),
    };
  }) as unknown as typeof fetch;
}

function show(widget: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{widget}</QueryClientProvider>);
}

beforeEach(() => {
  useSignageStore.setState({
    weatherLocation: { lat: -17.8, lon: 31, name: "Harare", source: "manual" },
  });
});

it("draws a five-day forecast without an iframe", async () => {
  mockFetch("ZW");
  show(<WeatherWidget />);
  expect(await screen.findByText("Partly cloudy")).toBeInTheDocument();
  expect(screen.getByText("20°")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(5);
  expect(document.querySelector("iframe")).toBeNull();
});

it("says so when the weather cannot be loaded", async () => {
  mockFetch("ZW", false);
  show(<WeatherWidget />);
  expect(
    await screen.findByText("Weather is not available"),
  ).toBeInTheDocument();
});

it("shows US dollars outside Singapore", async () => {
  mockFetch("ZW");
  show(
    <>
      <WeatherWidget />
      <StockTickerWidget />
    </>,
  );
  await screen.findByText("Partly cloudy");
  expect(await screen.findByText("$100.00")).toBeInTheDocument();
});

it("converts to Singapore dollars in Singapore", async () => {
  mockFetch("SG");
  show(<StockTickerWidget />);
  expect(await screen.findByText("S$125.00")).toBeInTheDocument();
});
