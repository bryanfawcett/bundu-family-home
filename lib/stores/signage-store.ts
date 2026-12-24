import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  persistableLocation,
  type SignageLocation,
} from "@/lib/signage/location";
import { DEFAULT_THEME, knownTheme, type ThemeId } from "@/lib/themes";

export interface WidgetVisibility {
  weather: boolean;
  stocks: boolean;
  clock: boolean;
  rates: boolean;
  news: boolean;
}

type WeatherLocation = SignageLocation;

interface SignageSettings {
  theme: ThemeId;
  clockFormat: "12h" | "24h";
  widgetVisibility: WidgetVisibility;
  // null until set in settings or auto-detected (GPS, then IP)
  weatherLocation: WeatherLocation | null;
  /** null until someone chooses: on in a browser, off in the TV app. */
  keepScreenOn: boolean | null;
}

interface SignageState extends SignageSettings {
  setTheme: (theme: ThemeId) => void;
  setClockFormat: (format: "12h" | "24h") => void;
  toggleWidget: (widget: keyof WidgetVisibility) => void;
  setWeatherLocation: (location: WeatherLocation | null) => void;
  setKeepScreenOn: (on: boolean) => void;
  resetSettings: () => void;
}

const DEFAULT_SETTINGS: SignageSettings = {
  theme: DEFAULT_THEME,
  clockFormat: "12h",
  widgetVisibility: {
    weather: true,
    stocks: true,
    clock: true,
    rates: true,
    news: true,
  },
  weatherLocation: null,
  keepScreenOn: null,
};

/**
 * v6 drops state that only served retired services or device pairing
 * (calendar, tasks, photos, portfolio, onboarding, temperature unit, stock
 * symbols, news preferences). Keep only what the display still reads.
 */
export function migrateSignageSettings(persisted: unknown): SignageSettings {
  const old = (persisted ?? {}) as Partial<{
    clockFormat: unknown;
    widgetVisibility: Record<string, unknown>;
    weatherLocation: unknown;
  }>;
  const widgetVisibility = { ...DEFAULT_SETTINGS.widgetVisibility };
  for (const key of Object.keys(widgetVisibility) as Array<
    keyof WidgetVisibility
  >) {
    const value = old.widgetVisibility?.[key];
    if (typeof value === "boolean") widgetVisibility[key] = value;
  }
  return {
    theme: DEFAULT_THEME,
    clockFormat:
      old.clockFormat === "24h" || old.clockFormat === "12h"
        ? old.clockFormat
        : DEFAULT_SETTINGS.clockFormat,
    widgetVisibility,
    // A saved fallback (or the old hard-coded London one) is dropped so the
    // display detects its real location again.
    weatherLocation: persistableLocation(
      (old.weatherLocation as WeatherLocation | null | undefined) ?? null,
    ),
    keepScreenOn: DEFAULT_SETTINGS.keepScreenOn,
  };
}

export const useSignageStore = create<SignageState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setTheme: (theme) => set({ theme }),
      setClockFormat: (format) => set({ clockFormat: format }),
      toggleWidget: (widget) =>
        set((state) => ({
          widgetVisibility: {
            ...state.widgetVisibility,
            [widget]: !state.widgetVisibility[widget],
          },
        })),
      setWeatherLocation: (location) => set({ weatherLocation: location }),
      setKeepScreenOn: (on) => set({ keepScreenOn: on }),
      resetSettings: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: "bundu-signage-settings",
      // v7: run the migration once more to drop a saved London fallback.
      version: 7,
      migrate: (persisted) => migrateSignageSettings(persisted),
      merge: (persisted, current) => {
        const saved = persisted as Partial<SignageSettings> | undefined;
        return { ...current, ...saved, theme: knownTheme(saved?.theme) };
      },
      partialize: (state) => ({
        theme: state.theme,
        clockFormat: state.clockFormat,
        widgetVisibility: state.widgetVisibility,
        // Never persist a fallback: it would stick and hide the real location.
        weatherLocation: persistableLocation(state.weatherLocation),
        keepScreenOn: state.keepScreenOn,
      }),
    },
  ),
);
