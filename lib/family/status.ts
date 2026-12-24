import { useQuery } from "@tanstack/react-query";

export const STATUS_PATH = "/api/family/me";

/** Who is signed in here, and how far their family has got. */
export interface FamilyStatus {
  /** Null while WorkOS can't be reached, and when the account has none. */
  name: string | null;
  email: string | null;
  familyName: string | null;
  /** What the sign-in says: a Guardian in WorkOS is a parent here. */
  isParent: boolean;
  /** What the family calls everyone who is in, and who is waiting to be. */
  here: string[];
  waiting: string[];
}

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
