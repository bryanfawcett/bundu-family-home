import { useQuery } from "@tanstack/react-query";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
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
