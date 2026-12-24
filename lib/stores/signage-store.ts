import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  persistableLocation,
  type SignageLocation,
} from "@/lib/signage/location";
import { DEFAULT_THEME, knownTheme, type ThemeId } from "@/lib/themes";

export interface WidgetVisibility {
  weather: boolean;
  clock: boolean;
  news: boolean;
  messages: boolean;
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
  /** null until someone chooses: off in a browser, on in the TV app. */
  screenSaver: boolean | null;
  /** Whether the list beside settings and the profile shows its names. */
  sidebarOpen: boolean;
}

interface SignageState extends SignageSettings {
  setTheme: (theme: ThemeId) => void;
  setClockFormat: (format: "12h" | "24h") => void;
  toggleWidget: (widget: keyof WidgetVisibility) => void;
  setWeatherLocation: (location: WeatherLocation | null) => void;
  setKeepScreenOn: (on: boolean) => void;
  setScreenSaver: (on: boolean) => void;
  toggleSidebar: () => void;
  resetSettings: () => void;
}

const DEFAULT_SETTINGS: SignageSettings = {
  theme: DEFAULT_THEME,
  clockFormat: "12h",
  widgetVisibility: {
    weather: true,
    clock: true,
    // Headlines aren't written for children, so an adult turns them on.
    news: false,
    messages: true,
  },
  weatherLocation: null,
  keepScreenOn: null,
  screenSaver: null,
  sidebarOpen: true,
};

/**
 * v6 drops state that only served retired services or device pairing
 * (calendar, tasks, photos, portfolio, onboarding, temperature unit, stock
 * symbols, news preferences). Keep only what the display still reads.
 *
 * v8 turns news off on screens that had it on by default. Someone can turn it
 * back on in settings.
 *
 * v9 drops the stock and exchange rate switches: they have their own page.
 *
 * v10 adds the family campfire, which starts on.
 *
 * v11 rounds a saved place to about a kilometre.
 */
export function migrateSignageSettings(
  persisted: unknown,
  version: number,
): SignageSettings {
  const old = (persisted ?? {}) as Partial<{
    clockFormat: unknown;
    widgetVisibility: Record<string, unknown>;
    weatherLocation: unknown;
    theme: unknown;
    keepScreenOn: unknown;
    screenSaver: unknown;
  }>;
  const widgetVisibility = { ...DEFAULT_SETTINGS.widgetVisibility };
  for (const key of Object.keys(widgetVisibility) as Array<
    keyof WidgetVisibility
  >) {
    const value = old.widgetVisibility?.[key];
    if (typeof value === "boolean") widgetVisibility[key] = value;
  }
  if (version < 8) widgetVisibility.news = false;
  return {
    theme: knownTheme(old.theme),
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
    keepScreenOn:
      typeof old.keepScreenOn === "boolean"
        ? old.keepScreenOn
        : DEFAULT_SETTINGS.keepScreenOn,
    screenSaver:
      typeof old.screenSaver === "boolean"
        ? old.screenSaver
        : DEFAULT_SETTINGS.screenSaver,
    // Newer than every version that needs a change.
    sidebarOpen: DEFAULT_SETTINGS.sidebarOpen,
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
      setScreenSaver: (on) => set({ screenSaver: on }),
      toggleSidebar: () =>
        set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      resetSettings: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: "bundu-signage-settings",
      version: 11,
      migrate: migrateSignageSettings,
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
        screenSaver: state.screenSaver,
        sidebarOpen: state.sidebarOpen,
      }),
    },
  ),
);
