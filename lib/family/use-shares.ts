"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FamilyShares } from "@/lib/signage/shares";
import { useFamilyAction } from "./use-family-room";

const KEY = ["family-shares"];

export function useShares({ enabled = true } = {}) {
  return useQuery<FamilyShares>({
    queryKey: KEY,
    queryFn: async () => {
      const response = await fetch("/api/family/stocks");
      if (!response.ok) throw new Error(`Shares: ${response.status}`);
      return (await response.json()).data;
    },
    retry: 1,
    enabled,
  });
}

/** Saves the list for the whole family, then reads it and its prices again. */
export function useSaveShares() {
  const act = useFamilyAction();
  const queryClient = useQueryClient();
  return async (symbols: string[] | null) => {
    await act("PUT", "stocks", { symbols });
    void queryClient.invalidateQueries({ queryKey: ["signage", "stocks"] });
    await queryClient.invalidateQueries({ queryKey: KEY });
  };
}
