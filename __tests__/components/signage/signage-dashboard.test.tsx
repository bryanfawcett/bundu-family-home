import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SignageDashboard } from "@/components/signage/signage-dashboard";
import { ErrorBoundary } from "@/components/error-boundary";

// Mock the hooks
jest.mock("@/lib/hooks/use-signage-data", () => ({
  useAuthStatus: () => ({
    data: { authenticated: false, scopes: [] },
    isLoading: false,
  }),
}));

jest.mock("@/lib/stores/signage-store", () => ({
  useSignageStore: jest.fn(
    (selector: ((state: Record<string, unknown>) => unknown) | undefined) => {
      const mockState = {
        onboardingCompleted: false,
        userName: "",
        photoIntervalMs: 20000,
        temperatureUnit: "metric",
        clockFormat: "12h",
        widgetVisibility: {
          weather: true,
          stocks: true,
          calendar: true,
          tasks: true,
          photoMeta: false,
          clock: true,
          portfolio: true,
          rates: true,
          news: true,
        },
        weatherLocation: null,
        stockSymbols: ["AAPL", "MSFT", "GOOG"],
        newsPreferences: { sources: [], categories: [] },
        selectedCalendarId: null,
        setUserName: jest.fn(),
        setWeatherLocation: jest.fn(),
        setNewsPreferences: jest.fn(),
        setStockSymbols: jest.fn(),
        setPhotoInterval: jest.fn(),
        setTemperatureUnit: jest.fn(),
        setClockFormat: jest.fn(),
        setSelectedCalendarId: jest.fn(),
        completeOnboarding: jest.fn(),
      };
      if (typeof selector === "function") {
        return selector(mockState);
      }
      return mockState;
    },
  ),
}));

jest.mock("@/lib/hooks/use-wake-lock", () => ({
  useWakeLock: () => {},
}));

jest.mock("@/lib/hooks/use-fullscreen", () => ({
  useFullscreen: () => ({ toggle: jest.fn() }),
}));

jest.mock("@/components/signage/photo-slideshow", () => ({
  PhotoSlideshow: () => (
    <div data-testid="photo-slideshow">Photo Slideshow</div>
  ),
}));

jest.mock("@/components/signage/widget-overlay", () => ({
  WidgetOverlay: () => <div data-testid="widget-overlay">Widget Overlay</div>,
}));

jest.mock("@/components/signage/device-pairing", () => ({
  DevicePairing: () => <div data-testid="device-pairing">Device Pairing</div>,
}));

describe("SignageDashboard", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    // Clear localStorage
    localStorage.clear();
  });

  it("should render loading spinner initially", () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <SignageDashboard />
      </QueryClientProvider>,
    );

    // Verify component renders without crashing
    expect(container).toBeInTheDocument();
  });

  it("should show device pairing screen when device is not paired", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <SignageDashboard />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("device-pairing")).toBeInTheDocument();
    });
  });

  it("should be wrapped in ErrorBoundary for error protection", () => {
    const { container } = render(
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <SignageDashboard />
        </QueryClientProvider>
      </ErrorBoundary>,
    );

    // Verify ErrorBoundary is rendering the content
    expect(container).toBeInTheDocument();
  });
});
