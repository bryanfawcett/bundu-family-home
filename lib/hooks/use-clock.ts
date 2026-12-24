import { useSyncExternalStore } from "react";

function everySecond(onChange: () => void) {
  const timer = setInterval(onChange, 1000);
  return () => clearInterval(timer);
}

/**
 * A value read from this device's clock each second, or null while rendering
 * on the server. Return a string, number or boolean: the component draws again
 * only when that changes.
 */
export function useClock<T extends string | number | boolean>(
  read: (now: Date) => T,
): T | null {
  return useSyncExternalStore(
    everySecond,
    () => read(new Date()),
    () => null,
  );
}
