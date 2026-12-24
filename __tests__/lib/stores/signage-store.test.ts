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
      ).toEqual(["clock", "messages", "news", "weather"]);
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
        useSignageStore.getState().toggleWidget("news");
      });

      const vis = useSignageStore.getState().widgetVisibility;
      expect(vis.news).toBe(true);
      expect(vis.weather).toBe(true);
      expect(vis.clock).toBe(true);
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

  describe("migrateSignageSettings", () => {
    it("keeps live settings and drops retired ones", () => {
      const migrated = migrateSignageSettings(
        {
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
        },
        5,
      );

      expect(migrated).toEqual({
        theme: "mzizi",
        clockFormat: "24h",
        weatherLocation: { lat: 1, lon: 2, name: "Harare" },
        keepScreenOn: null,
        screenSaver: null,
        sidebarOpen: true,
        widgetVisibility: {
          weather: false,
          clock: true,
          news: false,
          messages: true,
        },
      });
    });

    it("falls back to defaults for missing or invalid state", () => {
      expect(migrateSignageSettings(undefined, 0)).toEqual({
        theme: "mzizi",
        clockFormat: "12h",
        weatherLocation: null,
        keepScreenOn: null,
        screenSaver: null,
        sidebarOpen: true,
        widgetVisibility: {
          weather: true,
          clock: true,
          news: false,
          messages: true,
        },
      });
    });
  });

  describe("news", () => {
    const saved = {
      theme: "african-christmas",
      keepScreenOn: true,
      widgetVisibility: { clock: false, news: true },
    };

    it("starts off, so that an adult chooses to show it", () => {
      expect(useSignageStore.getState().widgetVisibility.news).toBe(false);
    });

    it("goes off once on a screen that already had it, and nothing else changes", () => {
      expect(migrateSignageSettings(saved, 7)).toMatchObject({
        theme: "african-christmas",
        keepScreenOn: true,
        widgetVisibility: { clock: false, news: false, weather: true },
      });
    });

    it("stays on when someone turned it on after that", () => {
      expect(migrateSignageSettings(saved, 8).widgetVisibility.news).toBe(true);
    });
  });

  describe("location persistence", () => {
    function persistedLocation() {
      const raw = localStorage.getItem("bundu-signage-settings");
      return raw ? JSON.parse(raw).state.weatherLocation : undefined;
    }

    it("shows a fallback location but never writes it to localStorage", () => {
      const fallback = {
        lat: -17.8292,
        lon: 31.0522,
        name: "Harare",
        source: "fallback" as const,
      };
      act(() => {
        useSignageStore.getState().setWeatherLocation(fallback);
      });
      expect(useSignageStore.getState().weatherLocation).toEqual(fallback);
      expect(persistedLocation()).toBeNull();
    });

    it("persists a detected or manual location", () => {
      const gps = {
        lat: 1.43,
        lon: 103.77,
        name: "Woodlands",
        source: "gps" as const,
      };
      act(() => {
        useSignageStore.getState().setWeatherLocation(gps);
      });
      expect(persistedLocation()).toEqual(gps);
    });

    it("migration drops the old saved London fallback", () => {
      expect(
        migrateSignageSettings(
          {
            weatherLocation: { lat: 51.5074, lon: -0.1278, name: "London" },
          },
          6,
        ).weatherLocation,
      ).toBeNull();
    });
  });
});
