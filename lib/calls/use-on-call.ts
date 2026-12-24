import { useQuery } from "@tanstack/react-query";
import { ON_CALL_PATH, type OnCall } from "./protocol";

const CHECK_MS = 15_000;

/** The names of who is on the family's call now. Empty when nobody is. */
export function useOnCall(): string[] {
  const { data } = useQuery({
    queryKey: ["family-on-call"],
    queryFn: async () => {
      const response = await fetch(ON_CALL_PATH, { cache: "no-store" });
      if (!response.ok) throw new Error("Can't tell who is on the call");
      const { data }: { data: OnCall } = await response.json();
      return data.names;
    },
    refetchInterval: CHECK_MS,
  });
  return data ?? [];
}
