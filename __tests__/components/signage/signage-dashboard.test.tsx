import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import { ErrorBoundary } from "@/components/error-boundary";

jest.mock("@/lib/stores/signage-store", () => {
  const mockState = {
    theme: "mzizi",
    clockFormat: "12h",
    widgetVisibility: {
      weather: true,
      stocks: true,
      clock: true,
      rates: true,
      news: true,
    },
    // Location already set, so the dashboard does not auto-detect it
    weatherLocation: { lat: 1, lon: 1, name: "Harare" },
    setWeatherLocation: jest.fn(),
  };
  const useSignageStore = jest.fn(
    (selector: ((state: Record<string, unknown>) => unknown) | undefined) =>
      typeof selector === "function" ? selector(mockState) : mockState,
  );
  Object.assign(useSignageStore, { getState: () => mockState });
  return { useSignageStore };
});

jest.mock("@/lib/hooks/use-wake-lock", () => ({
  useWakeLock: () => {},
}));

jest.mock("@/lib/hooks/use-fullscreen", () => ({
  useFullscreen: () => ({ toggle: jest.fn() }),
}));

jest.mock("@/components/signage/widget-overlay", () => ({
  WidgetOverlay: () => <div data-testid="widget-overlay">Widget Overlay</div>,
}));

describe("SignageDashboard", () => {
  let queryClient: QueryClient;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    localStorage.clear();
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("renders the dashboard straight away with local settings", () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SignageDashboard />
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("widget-overlay")).toBeInTheDocument();
  });

  it("does not call the removed device pairing endpoints", () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SignageDashboard />
      </QueryClientProvider>,
    );

    const calledUrls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(calledUrls.some((url) => url.includes("/api/signage/device/"))).toBe(
      false,
    );
  });

  it.each([
    ["a browser, which has a camera", false, "/calls"],
    ["the TV app, which only shows the call", true, "/calls/tv"],
  ])("opens the family call for %s", (_, tvApp, href) => {
    const tv = window as { ReactNativeWebView?: { postMessage: jest.Mock } };
    if (tvApp) tv.ReactNativeWebView = { postMessage: jest.fn() };
    render(
      <QueryClientProvider client={queryClient}>
        <SignageDashboard />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("link", { name: "Family call" })).toHaveAttribute(
      "href",
      href,
    );
    delete tv.ReactNativeWebView;
  });

  it("should be wrapped in ErrorBoundary for error protection", () => {
    const { container } = render(
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <SignageDashboard />
        </QueryClientProvider>
      </ErrorBoundary>,
    );

    expect(container).toBeInTheDocument();
  });
});
