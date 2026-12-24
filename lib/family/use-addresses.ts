"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AddressKind, OwnAddresses } from "./address-types";
import { useFamilyAction } from "./use-family-room";

const KEY = ["own-addresses"];

export function useAddresses() {
  return useQuery<OwnAddresses>({
    queryKey: KEY,
    queryFn: async () => {
      const response = await fetch("/api/family/addresses");
      if (!response.ok) throw new Error(`Addresses: ${response.status}`);
      return (await response.json()).data;
    },
    retry: 1,
  });
}

/** Saves an address, or removes it when there is none, then reads them again. */
export function useSaveAddress() {
  const act = useFamilyAction();
  const queryClient = useQueryClient();
  return async (kind: AddressKind, address: string | null) => {
    await (address === null
      ? act("DELETE", "addresses", { kind })
      : act("PUT", "addresses", { kind, address }));
    await queryClient.invalidateQueries({ queryKey: KEY });
  };
}
