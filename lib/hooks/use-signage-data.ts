import { useQuery } from "@tanstack/react-query";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import type { SignageWeather } from "@/lib/weather-api";
import type { NewsHeadline } from "@/lib/types/signage";
import type { StockQuote } from "@/lib/api/stocks";
import type { ExchangeRate } from "@/app/api/signage/rates/route";

export function useSignageStocks(symbols?: string[]) {
  const symbolsParam = symbols?.length ? `?symbols=${symbols.join(",")}` : "";
  return useQuery<{ stocks: StockQuote[] }>({
    queryKey: ["signage", "stocks", symbols],
    queryFn: async () => {
      const res = await fetch(`/api/signage/stocks${symbolsParam}`);
      if (!res.ok) throw new Error("Failed to fetch stocks");
      return res.json();
    },
    refetchInterval: SIGNAGE_CONFIG.STOCKS_REFETCH_MS,
    staleTime: 30 * 1000,
  });
}

export function useExchangeRates() {
  return useQuery<{ rates: ExchangeRate[] }>({
    queryKey: ["signage", "rates"],
    queryFn: async () => {
      const res = await fetch("/api/signage/rates");
      if (!res.ok) throw new Error("Failed to fetch exchange rates");
      return res.json();
    },
    refetchInterval: 5 * 60 * 1000, // 5 minutes
    staleTime: 2 * 60 * 1000,
  });
}

export function useSignageWeather(
  location: { lat: number; lon: number } | null,
) {
  const query = useQuery<SignageWeather>({
    queryKey: ["signage", "weather", location?.lat, location?.lon],
    queryFn: async () => {
      const { lat, lon } = location!;
      const res = await fetch(`/api/signage/weather?lat=${lat}&lon=${lon}`);
      if (!res.ok) throw new Error("Failed to fetch weather");
      return res.json();
    },
    enabled: location !== null,
    refetchInterval: SIGNAGE_CONFIG.WEATHER_REFETCH_MS,
    staleTime: 5 * 60 * 1000,
  });
  // The last weather stays up while a new one can't be had, but not for ever.
  const tooOld =
    query.errorUpdatedAt - query.dataUpdatedAt > SIGNAGE_CONFIG.WEATHER_KEPT_MS;
  return { ...query, data: tooOld ? undefined : query.data };
}

export function useNews() {
  return useQuery<{ headlines: NewsHeadline[] }>({
    queryKey: ["signage", "news"],
    queryFn: async () => {
      const res = await fetch("/api/signage/news");
      if (!res.ok) throw new Error("Failed to fetch news");
      return res.json();
    },
    refetchInterval: 10 * 60 * 1000, // 10 minutes
    staleTime: 5 * 60 * 1000,
  });
}
