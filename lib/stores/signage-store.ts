import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WidgetVisibility {
  weather: boolean;
  stocks: boolean;
  calendar: boolean;
  tasks: boolean;
  photoMeta: boolean;
  clock: boolean;
  portfolio: boolean;
  rates: boolean;
  news: boolean;
}

interface WeatherLocation {
  lat: number;
  lon: number;
  name: string;
}

interface NewsPreferences {
  sources: string[];
  categories: string[];
}

interface SignageState {
  // Onboarding
  onboardingCompleted: boolean;
  userName: string;

  // Display settings
  photoIntervalMs: number;
  temperatureUnit: "metric" | "imperial";
  clockFormat: "12h" | "24h";
  widgetVisibility: WidgetVisibility;

  // Location
  weatherLocation: WeatherLocation | null;

  // Stocks
  stockSymbols: string[];

  // News
  newsPreferences: NewsPreferences;

  // Calendar
  selectedCalendarId: string | null;

  // Actions
  completeOnboarding: () => void;
  setUserName: (name: string) => void;
  setPhotoInterval: (ms: number) => void;
  setStockSymbols: (symbols: string[]) => void;
  setTemperatureUnit: (unit: "metric" | "imperial") => void;
  setClockFormat: (format: "12h" | "24h") => void;
  toggleWidget: (widget: keyof WidgetVisibility) => void;
  setWeatherLocation: (location: WeatherLocation | null) => void;
  setNewsPreferences: (prefs: NewsPreferences) => void;
  setSelectedCalendarId: (id: string | null) => void;
  resetSettings: () => void;
}

const DEFAULT_NEWS_SOURCES = ["bbc-news", "reuters", "the-verge", "techcrunch"];
const DEFAULT_NEWS_CATEGORIES = ["technology", "business", "science"];

export const useSignageStore = create<SignageState>()(
  persist(
    (set) => ({
      // Onboarding
      onboardingCompleted: false,
      userName: "",

      // Display settings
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

      // Location - null until set during onboarding
      weatherLocation: null,

      // Stocks
      stockSymbols: ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"],

      // News
      newsPreferences: {
        sources: DEFAULT_NEWS_SOURCES,
        categories: DEFAULT_NEWS_CATEGORIES,
      },

      // Calendar
      selectedCalendarId: null,

      // Actions
      completeOnboarding: () => set({ onboardingCompleted: true }),
      setUserName: (name) => set({ userName: name }),
      setPhotoInterval: (ms) => set({ photoIntervalMs: ms }),
      setStockSymbols: (symbols) => set({ stockSymbols: symbols }),
      setTemperatureUnit: (unit) => set({ temperatureUnit: unit }),
      setClockFormat: (format) => set({ clockFormat: format }),
      toggleWidget: (widget) =>
        set((state) => ({
          widgetVisibility: {
            ...state.widgetVisibility,
            [widget]: !state.widgetVisibility[widget],
          },
        })),
      setWeatherLocation: (location) => set({ weatherLocation: location }),
      setNewsPreferences: (prefs) => set({ newsPreferences: prefs }),
      setSelectedCalendarId: (id) => set({ selectedCalendarId: id }),
      resetSettings: () =>
        set({
          onboardingCompleted: false,
          userName: "",
          weatherLocation: null,
          newsPreferences: {
            sources: DEFAULT_NEWS_SOURCES,
            categories: DEFAULT_NEWS_CATEGORIES,
          },
        }),
    }),
    {
      name: "bundu-signage-settings",
      version: 5,
    },
  ),
);
