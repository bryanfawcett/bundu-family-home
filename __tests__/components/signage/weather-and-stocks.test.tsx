import { render, screen } from "@testing-library/react";
import { act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WeatherWidget } from "@/components/signage/widgets/weather-widget";
import { StocksBoard } from "@/components/stocks/stocks-board";
import { useSignageStore } from "@/lib/stores/signage-store";

function weather(country: string) {
  return {
    location: { country },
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
    const { pathname } = new URL(String(input), "http://localhost");
    if (pathname === "/api/signage/weather")
      return { ok: weatherOk, json: async () => weather(country) };
    if (pathname === "/api/family/stocks")
      return { ok: true, json: async () => ({ data: { canChange: false } }) };
    if (pathname.endsWith("/stocks"))
      return {
        ok: true,
        json: async () => ({
          symbols: ["AAPL", "NPN.JO"],
          stocks: [
            {
              symbol: "AAPL",
              name: "Apple Inc.",
              price: 100,
              currency: "USD",
              changePercent: 1,
            },
            {
              symbol: "NPN.JO",
              name: "Naspers Limited",
              price: 735.51,
              currency: "ZAR",
              changePercent: null,
            },
          ],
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
  return client;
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

it("keeps the last weather through a failure, but not for hours", async () => {
  mockFetch("ZW");
  const client = show(<WeatherWidget />);
  await screen.findByText("Partly cloudy");
  mockFetch("ZW", false);
  await act(() => client.refetchQueries());
  expect(screen.getByText("Partly cloudy")).toBeInTheDocument();

  const later = Date.now() + 4 * 60 * 60 * 1000;
  const clock = jest.spyOn(Date, "now").mockReturnValue(later);
  await act(() => client.refetchQueries());
  expect(
    await screen.findByText("Weather is not available"),
  ).toBeInTheDocument();
  clock.mockRestore();
});

it("says when the place is only a guess", async () => {
  mockFetch("ZW");
  show(<WeatherWidget />);
  await screen.findByText("Partly cloudy");
  expect(screen.queryByText(/Choose your place/)).toBeNull();
  act(() =>
    useSignageStore.setState({
      weatherLocation: { lat: -17.8, lon: 31, name: "Harare", source: "ip" },
    }),
  );
  expect(await screen.findByText(/Choose your place/)).toBeInTheDocument();
});

it("shows US dollars outside Singapore", async () => {
  mockFetch("ZW");
  show(
    <>
      <WeatherWidget />
      <StocksBoard />
    </>,
  );
  await screen.findByText("Partly cloudy");
  expect(await screen.findByText("$100.00")).toBeInTheDocument();
});

it("converts to Singapore dollars in Singapore", async () => {
  mockFetch("SG");
  show(<StocksBoard />);
  expect(await screen.findByText("S$125.00")).toBeInTheDocument();
  expect(screen.getByText(/ZAR.735\.51/)).toBeInTheDocument();
});

it("lists shares and rates, and leads back to the display", async () => {
  mockFetch("ZW");
  show(<StocksBoard />);
  expect(await screen.findByText("AAPL")).toBeInTheDocument();
  expect(await screen.findByText("0.8000")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Bundu Family" }),
  ).toBeInTheDocument();
});
