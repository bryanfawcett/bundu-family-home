import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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

interface SignageState {
  photoIntervalMs: number;
  stockSymbols: string[];
  temperatureUnit: 'metric' | 'imperial';
  clockFormat: '12h' | '24h';
  widgetVisibility: WidgetVisibility;
  weatherLocation: WeatherLocation | null;
  selectedCalendarId: string | null;

  setPhotoInterval: (ms: number) => void;
  setStockSymbols: (symbols: string[]) => void;
  setTemperatureUnit: (unit: 'metric' | 'imperial') => void;
  setClockFormat: (format: '12h' | '24h') => void;
  toggleWidget: (widget: keyof WidgetVisibility) => void;
  setWeatherLocation: (location: WeatherLocation | null) => void;
  setSelectedCalendarId: (id: string | null) => void;
}

export const useSignageStore = create<SignageState>()(
  persist(
    (set) => ({
      photoIntervalMs: 20000,
      stockSymbols: ['AAPL', 'MSFT', 'GOOG', 'AMZN', 'TSLA'],
      temperatureUnit: 'metric',
      clockFormat: '12h',
      widgetVisibility: {
        weather: true,
        stocks: true,
        calendar: true,
        tasks: true,
        photoMeta: true,
        clock: true,
        portfolio: true,
        rates: true,
        news: true,
      },
      weatherLocation: { lat: 1.3521, lon: 103.8198, name: 'Singapore' },
      selectedCalendarId: null,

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
      setSelectedCalendarId: (id) => set({ selectedCalendarId: id }),
    }),
    {
      name: 'bundu-signage-settings',
      version: 4,
    }
  )
);
