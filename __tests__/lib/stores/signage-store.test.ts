import { act } from "@testing-library/react";
import {
  useSignageStore,
  migrateSignageSettings,
} from "@/lib/stores/signage-store";

// Reset store before each test
beforeEach(() => {
  act(() => {
    useSignageStore.getState().resetSettings();
  });
});

describe("Signage Store", () => {
  describe("display settings", () => {
    it("should set clock format", () => {
      act(() => {
        useSignageStore.getState().setClockFormat("24h");
      });

      expect(useSignageStore.getState().clockFormat).toBe("24h");
    });
  });

  describe("widget visibility", () => {
    it("should only have widgets the display still renders", () => {
      expect(
        Object.keys(useSignageStore.getState().widgetVisibility).sort(),
      ).toEqual(["clock", "news", "rates", "stocks", "weather"]);
    });

    it("should toggle a widget off and on", () => {
      expect(useSignageStore.getState().widgetVisibility.weather).toBe(true);

      act(() => {
        useSignageStore.getState().toggleWidget("weather");
      });

      expect(useSignageStore.getState().widgetVisibility.weather).toBe(false);

      act(() => {
        useSignageStore.getState().toggleWidget("weather");
      });

      expect(useSignageStore.getState().widgetVisibility.weather).toBe(true);
    });

    it("should only toggle the specified widget", () => {
      act(() => {
        useSignageStore.getState().toggleWidget("stocks");
      });

      const vis = useSignageStore.getState().widgetVisibility;
      expect(vis.stocks).toBe(false);
      expect(vis.weather).toBe(true);
      expect(vis.news).toBe(true);
    });
  });

  describe("weather location", () => {
    it("should start with null location", () => {
      expect(useSignageStore.getState().weatherLocation).toBeNull();
    });

    it("should set weather location", () => {
      const location = { lat: 1.3521, lon: 103.8198, name: "Singapore" };

      act(() => {
        useSignageStore.getState().setWeatherLocation(location);
      });

      expect(useSignageStore.getState().weatherLocation).toEqual(location);
    });

    it("should clear weather location", () => {
      act(() => {
        useSignageStore
          .getState()
          .setWeatherLocation({ lat: 1, lon: 1, name: "Test" });
        useSignageStore.getState().setWeatherLocation(null);
      });

      expect(useSignageStore.getState().weatherLocation).toBeNull();
    });
  });

  describe("resetSettings", () => {
    it("should reset to defaults", () => {
      act(() => {
        useSignageStore.getState().setClockFormat("24h");
        useSignageStore
          .getState()
          .setWeatherLocation({ lat: 1, lon: 1, name: "Test" });
      });

      act(() => {
        useSignageStore.getState().resetSettings();
      });

      const state = useSignageStore.getState();
      expect(state.clockFormat).toBe("12h");
      expect(state.weatherLocation).toBeNull();
    });
  });

  describe("migrateSignageSettings (v5 to v6)", () => {
    it("keeps live settings and drops retired ones", () => {
      const migrated = migrateSignageSettings({
        onboardingCompleted: true,
        userName: "Test",
        photoIntervalMs: 30000,
        temperatureUnit: "imperial",
        clockFormat: "24h",
        selectedCalendarId: "cal-123",
        stockSymbols: ["AAPL"],
        weatherLocation: { lat: 1, lon: 2, name: "Harare" },
        widgetVisibility: {
          weather: false,
          stocks: true,
          calendar: true,
          tasks: true,
          photoMeta: false,
          clock: true,
          portfolio: true,
          rates: false,
          news: true,
        },
      });

      expect(migrated).toEqual({
        clockFormat: "24h",
        weatherLocation: { lat: 1, lon: 2, name: "Harare" },
        widgetVisibility: {
          weather: false,
          stocks: true,
          clock: true,
          rates: false,
          news: true,
        },
      });
    });

    it("falls back to defaults for missing or invalid state", () => {
      expect(migrateSignageSettings(undefined)).toEqual({
        clockFormat: "12h",
        weatherLocation: null,
        widgetVisibility: {
          weather: true,
          stocks: true,
          clock: true,
          rates: true,
          news: true,
        },
      });
    });
  });
});
