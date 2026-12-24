import { useQuery } from "@tanstack/react-query";
import type { FamilyStatus } from "./status-type";

export const STATUS_PATH = "/api/family/me";

async function load(): Promise<FamilyStatus> {
  const response = await fetch(STATUS_PATH, { cache: "no-store" });
  if (!response.ok) throw new Error(`Status: ${response.status}`);
  const { data }: { data: FamilyStatus } = await response.json();
  return data;
}

export function useFamilyStatus() {
  return useQuery({
    queryKey: ["family-status"],
    queryFn: load,
    staleTime: 60_000,
  });
}
