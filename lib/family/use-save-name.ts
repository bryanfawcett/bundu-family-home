"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useFamilyAction } from "@/lib/family/use-family-room";

/** Saves the one name of the family and every Mukoko app, then reads it again. */
export function useSaveName() {
  const act = useFamilyAction();
  const queryClient = useQueryClient();
  return async (name: string) => {
    await act("PUT", "name", { name });
    await queryClient.invalidateQueries({ queryKey: ["family-status"] });
  };
}
