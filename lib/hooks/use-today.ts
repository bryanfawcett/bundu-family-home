import { useSyncExternalStore } from "react";
import { format } from "date-fns";

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 30_000);
  return () => clearInterval(timer);
}

/** Today as a local "yyyy-MM-dd", or null while rendering on the server. */
export function useToday(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => format(new Date(), "yyyy-MM-dd"),
    () => null,
  );
}
