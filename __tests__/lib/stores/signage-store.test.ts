import { act } from "@testing-library/react";
import { useSignageStore } from "@/lib/stores/signage-store";

// Reset store before each test
beforeEach(() => {
  act(() => {
    useSignageStore.getState().resetSettings();
  });
});

describe("Signage Store", () => {
  describe("onboarding", () => {
    it("should start with onboarding incomplete", () => {
      expect(useSignageStore.getState().onboardingCompleted).toBe(false);
    });

    it("should complete onboarding", () => {
      act(() => {
        useSignageStore.getState().completeOnboarding();
      });

      expect(useSignageStore.getState().onboardingCompleted).toBe(true);
    });
  });

  describe("user settings", () => {
    it("should set user name", () => {
      act(() => {
        useSignageStore.getState().setUserName("Test User");
      });

      expect(useSignageStore.getState().userName).toBe("Test User");
    });

    it("should set photo interval", () => {
      act(() => {
        useSignageStore.getState().setPhotoInterval(30000);
      });

      expect(useSignageStore.getState().photoIntervalMs).toBe(30000);
    });

    it("should set temperature unit", () => {
      act(() => {
        useSignageStore.getState().setTemperatureUnit("imperial");
      });

      expect(useSignageStore.getState().temperatureUnit).toBe("imperial");
    });

    it("should set clock format", () => {
      act(() => {
        useSignageStore.getState().setClockFormat("24h");
      });

      expect(useSignageStore.getState().clockFormat).toBe("24h");
    });
  });

  describe("widget visibility", () => {
    it("should toggle a widget off and on", () => {
      // Weather starts as true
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
      expect(vis.weather).toBe(true); // Others unchanged
      expect(vis.calendar).toBe(true);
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

  describe("stock symbols", () => {
    it("should set stock symbols", () => {
      act(() => {
        useSignageStore.getState().setStockSymbols(["AAPL", "GOOG"]);
      });

      expect(useSignageStore.getState().stockSymbols).toEqual(["AAPL", "GOOG"]);
    });
  });

  describe("news preferences", () => {
    it("should set news preferences", () => {
      const prefs = { sources: ["bbc-news"], categories: ["tech"] };

      act(() => {
        useSignageStore.getState().setNewsPreferences(prefs);
      });

      expect(useSignageStore.getState().newsPreferences).toEqual(prefs);
    });
  });

  describe("calendar", () => {
    it("should set selected calendar id", () => {
      act(() => {
        useSignageStore.getState().setSelectedCalendarId("cal-123");
      });

      expect(useSignageStore.getState().selectedCalendarId).toBe("cal-123");
    });
  });

  describe("resetSettings", () => {
    it("should reset to defaults", () => {
      act(() => {
        useSignageStore.getState().completeOnboarding();
        useSignageStore.getState().setUserName("Test");
        useSignageStore
          .getState()
          .setWeatherLocation({ lat: 1, lon: 1, name: "Test" });
      });

      act(() => {
        useSignageStore.getState().resetSettings();
      });

      const state = useSignageStore.getState();
      expect(state.onboardingCompleted).toBe(false);
      expect(state.userName).toBe("");
      expect(state.weatherLocation).toBeNull();
    });
  });
});
