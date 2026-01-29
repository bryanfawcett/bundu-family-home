import { useQuery } from '@tanstack/react-query';
import { SIGNAGE_CONFIG } from '@/lib/config/constants';
import type { WeatherData, CalendarEvent, GoogleTask, SignagePhoto, NewsHeadline, ForecastData } from '@/lib/types/signage';
import type { StockQuote } from '@/lib/api/stocks';
import type { ExchangeRate } from '@/app/api/signage/rates/route';
import type { Transaction } from '@/lib/stores/portfolio-store';

export interface AuthStatus {
  authenticated: boolean;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
  authenticatedAt?: string;
}

export function useAuthStatus() {
  return useQuery({
    queryKey: ['signage', 'auth'],
    queryFn: async (): Promise<AuthStatus> => {
      const res = await fetch('/api/auth/google/token');
      if (!res.ok) return { authenticated: false, scopes: [] };
      return res.json();
    },
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });
}

export function useWeather(lat: number | null, lon: number | null) {
  return useQuery<WeatherData>({
    queryKey: ['signage', 'weather', lat, lon],
    queryFn: async () => {
      const res = await fetch(`/api/signage/weather?lat=${lat}&lon=${lon}`);
      if (!res.ok) throw new Error('Failed to fetch weather');
      return res.json();
    },
    enabled: lat !== null && lon !== null,
    refetchInterval: SIGNAGE_CONFIG.WEATHER_REFETCH_MS,
    staleTime: 15 * 60 * 1000,
  });
}

export function useSignageStocks(symbols?: string[]) {
  const symbolsParam = symbols?.length ? `?symbols=${symbols.join(',')}` : '';
  return useQuery<{ stocks: StockQuote[] }>({
    queryKey: ['signage', 'stocks', symbols],
    queryFn: async () => {
      const res = await fetch(`/api/signage/stocks${symbolsParam}`);
      if (!res.ok) throw new Error('Failed to fetch stocks');
      return res.json();
    },
    refetchInterval: SIGNAGE_CONFIG.STOCKS_REFETCH_MS,
    staleTime: 30 * 1000,
  });
}

export function useCalendarEvents(calendarId?: string | null) {
  const params = calendarId ? `?calendarId=${encodeURIComponent(calendarId)}` : '';
  return useQuery<{ events: CalendarEvent[] }>({
    queryKey: ['signage', 'calendar', calendarId],
    queryFn: async () => {
      const res = await fetch(`/api/signage/calendar${params}`);
      if (!res.ok) throw new Error('Failed to fetch calendar');
      return res.json();
    },
    refetchInterval: SIGNAGE_CONFIG.CALENDAR_REFETCH_MS,
    staleTime: 2 * 60 * 1000,
  });
}

export function useCalendarList(enabled: boolean) {
  return useQuery<{ calendars: Array<{ id: string; summary: string; primary: boolean; backgroundColor: string }> }>({
    queryKey: ['signage', 'calendarList'],
    queryFn: async () => {
      const res = await fetch('/api/signage/calendar/list');
      if (!res.ok) throw new Error('Failed to fetch calendar list');
      return res.json();
    },
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useGoogleTasks() {
  return useQuery<{ tasks: GoogleTask[] }>({
    queryKey: ['signage', 'tasks'],
    queryFn: async () => {
      const res = await fetch('/api/signage/tasks');
      if (!res.ok) throw new Error('Failed to fetch tasks');
      return res.json();
    },
    refetchInterval: SIGNAGE_CONFIG.TASKS_REFETCH_MS,
    staleTime: 2 * 60 * 1000,
  });
}

export function useGooglePhotos(enabled: boolean) {
  return useQuery<{ photos: SignagePhoto[]; nextPageToken: string | null }>({
    queryKey: ['signage', 'photos', 'google'],
    queryFn: async () => {
      const res = await fetch('/api/signage/photos');
      if (!res.ok) throw new Error('Failed to fetch photos');
      const data = await res.json();
      return {
        ...data,
        photos: data.photos.map((p: SignagePhoto) => ({ ...p, source: 'google' as const })),
      };
    },
    enabled,
    refetchInterval: SIGNAGE_CONFIG.PHOTOS_LIST_REFETCH_MS,
    staleTime: 5 * 60 * 1000,
  });
}

export function useExchangeRates() {
  return useQuery<{ rates: ExchangeRate[] }>({
    queryKey: ['signage', 'rates'],
    queryFn: async () => {
      const res = await fetch('/api/signage/rates');
      if (!res.ok) throw new Error('Failed to fetch exchange rates');
      return res.json();
    },
    refetchInterval: 5 * 60 * 1000, // 5 minutes
    staleTime: 2 * 60 * 1000,
  });
}

export function useNews() {
  return useQuery<{ headlines: NewsHeadline[] }>({
    queryKey: ['signage', 'news'],
    queryFn: async () => {
      const res = await fetch('/api/signage/news');
      if (!res.ok) throw new Error('Failed to fetch news');
      return res.json();
    },
    refetchInterval: 10 * 60 * 1000, // 10 minutes
    staleTime: 5 * 60 * 1000,
  });
}

export function useForecast(lat: number | null, lon: number | null) {
  return useQuery<ForecastData>({
    queryKey: ['signage', 'forecast', lat, lon],
    queryFn: async () => {
      const res = await fetch(`/api/signage/forecast?lat=${lat}&lon=${lon}`);
      if (!res.ok) throw new Error('Failed to fetch forecast');
      return res.json();
    },
    enabled: lat !== null && lon !== null,
    refetchInterval: SIGNAGE_CONFIG.WEATHER_REFETCH_MS,
    staleTime: 15 * 60 * 1000,
  });
}

export function useUnsplashPhotos(enabled: boolean) {
  return useQuery<{ photos: SignagePhoto[]; nextPageToken: string | null }>({
    queryKey: ['signage', 'photos', 'unsplash'],
    queryFn: async () => {
      const res = await fetch('/api/signage/photos/unsplash');
      if (!res.ok) throw new Error('Failed to fetch Unsplash photos');
      return res.json();
    },
    enabled,
    refetchInterval: 60 * 60 * 1000, // 1 hour
    staleTime: 30 * 60 * 1000,
  });
}

export function usePortfolioTransactions() {
  return useQuery<{ transactions: Transaction[] }>({
    queryKey: ['signage', 'portfolio-transactions'],
    queryFn: async () => {
      // Include deviceId to scope transactions to the device owner
      const deviceId = typeof window !== 'undefined'
        ? localStorage.getItem('bundu-device-id')
        : null;
      const params = deviceId ? `?deviceId=${deviceId}` : '';
      const res = await fetch(`/api/signage/transactions${params}`);
      if (!res.ok) throw new Error('Failed to fetch portfolio transactions');
      return res.json();
    },
    refetchInterval: 10 * 60 * 1000, // 10 minutes
    staleTime: 5 * 60 * 1000,
  });
}

export interface UserDevice {
  id: string;
  name: string;
  type: 'tv' | 'tablet' | 'other';
  lastSeenAt: string;
  createdAt: string;
  isOnline: boolean;
}

export function useUserDevices() {
  return useQuery<{ devices: UserDevice[] }>({
    queryKey: ['user', 'devices'],
    queryFn: async () => {
      const res = await fetch('/api/user/devices');
      if (!res.ok) throw new Error('Failed to fetch devices');
      return res.json();
    },
    staleTime: 30 * 1000,
  });
}
