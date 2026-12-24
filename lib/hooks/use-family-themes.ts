"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  familyThemeId,
  isFamilyThemeId,
  type SavedTheme,
} from "@/lib/family-themes/theme";
import { useSignageStore } from "@/lib/stores/signage-store";

const KEY = ["family-themes"];

async function fetchThemes(): Promise<SavedTheme[]> {
  const response = await fetch("/api/themes");
  if (!response.ok) throw new Error(`Themes returned ${response.status}`);
  return (await response.json()).themes;
}

/** The family's own themes. It asks again whenever something shows them. */
export function useFamilyThemes() {
  return useQuery({ queryKey: KEY, queryFn: fetchThemes, staleTime: 0 });
}

export function useRefreshFamilyThemes() {
  const client = useQueryClient();
  return useCallback(
    () => client.invalidateQueries({ queryKey: KEY }),
    [client],
  );
}

/** The uploaded theme on this screen. Null for a built-in or removed one. */
export function useFamilyTheme(): SavedTheme | null {
  const chosen = useSignageStore((s) => s.theme);
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: fetchThemes,
    enabled: isFamilyThemeId(chosen),
    staleTime: Infinity,
    // A TV that starts before its Wi-Fi does must still get its theme.
    refetchInterval: ({ state }) => (state.data ? false : 60_000),
  });
  return data?.find((one) => familyThemeId(one.id) === chosen) ?? null;
}
