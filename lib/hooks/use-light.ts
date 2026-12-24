import { createContext, use, useCallback } from "react";
import { lightAt, type Light } from "@/lib/signage/daylight";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useClock } from "./use-clock";

/** Set while one light fades into the next, so that each scene keeps its own. */
export const LightContext = createContext<Light | null>(null);

/**
 * The light outside, where this device is. It is null while rendering on the
 * server, which knows neither the place nor the time there.
 */
export function useLight(): Light | null {
  const place = useSignageStore((s) => s.weatherLocation);
  const read = useCallback((now: Date) => lightAt(now, place), [place]);
  const now = useClock(read);
  return use(LightContext) ?? now;
}
