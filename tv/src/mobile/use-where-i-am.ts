import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
  type LocationObject,
} from "expo-location";
import { fetchPlaceName } from "../apple/api";
import type { Place } from "../apple/preferences";
import { STORE } from "../apple/sample";
import { placeAt, sameSpot } from "./where";

/**
 * Where this phone or tablet is, for the weather and the light in the themes.
 *
 * Only roughly, only while the app is open, and only once someone has said yes.
 * The position is rounded before it is kept or sent, and only the last one is
 * kept. Nothing asks until `follow` is called, which is for a tap.
 */

const HALF_HOUR = 30 * 60_000;
const TIMEOUT_MS = 15_000;
const GPS_TIMEOUT_MS = 30_000;

/** "refused" is for good: only the device's own settings can change it. */
export type Following = "unknown" | "can-ask" | "on" | "refused";

const orNothing = <T>(
  work: Promise<T>,
  timeout = TIMEOUT_MS,
): Promise<T | null> =>
  Promise.race([
    work.catch(() => null),
    new Promise<null>((resolve) => setTimeout(resolve, timeout, null)),
  ]);

/**
 * From Wi-Fi and phone masts, which is quick. Where those can't tell, such as
 * far from a town, from GPS. The device blurs that too, as nobody is asked for
 * more than a rough position.
 */
async function position(): Promise<LocationObject | null> {
  return (
    (await orNothing(getLastKnownPositionAsync({ maxAge: HALF_HOUR / 2 }))) ??
    (await orNothing(getCurrentPositionAsync({ accuracy: Accuracy.Low }))) ??
    (await orNothing(
      getCurrentPositionAsync({ accuracy: Accuracy.High }),
      GPS_TIMEOUT_MS,
    ))
  );
}

async function permission(
  ask: typeof getForegroundPermissionsAsync,
): Promise<Following> {
  const { granted, canAskAgain } = await ask();
  return granted ? "on" : canAskAgain ? "can-ask" : "refused";
}

export function useWhereIAm() {
  const [following, setFollowing] = useState<Following>("unknown");
  const [place, setPlace] = useState<Place | null>(null);
  /** "looking" only after a tap. "lost" when the last try found nothing. */
  const [search, setSearch] = useState<"idle" | "looking" | "lost">("idle");

  const look = useCallback(
    async (ask: typeof getForegroundPermissionsAsync) => {
      if (STORE) return null;
      const next = await permission(ask).catch((): Following => "unknown");
      setFollowing(next);
      if (next !== "on") {
        setPlace(null);
        setSearch("idle");
        return null;
      }
      const spot = placeAt((await position())?.coords);
      setSearch(spot ? "idle" : "lost");
      if (!spot) return null;
      // At once, for the weather. The name can take a moment.
      setPlace((last) => (sameSpot(last, spot) ? last : spot));
      const name = await fetchPlaceName(spot).catch(() => null);
      const named = name ? { ...spot, name } : spot;
      if (name) setPlace((last) => (sameSpot(last, spot) ? named : last));
      return named;
    },
    [],
  );

  useEffect(() => {
    const again = () => void look(getForegroundPermissionsAsync);
    again();
    const timer = setInterval(again, HALF_HOUR);
    // Someone may have travelled, or changed their mind in the settings.
    const active = AppState.addEventListener("change", (state) => {
      if (state === "active") again();
    });
    return () => {
      clearInterval(timer);
      active.remove();
    };
  }, [look]);

  /** Asks, the first time. Null when there is no position. */
  const follow = useCallback(() => {
    setSearch("looking");
    return look(requestForegroundPermissionsAsync);
  }, [look]);
  return { place, following, search, follow };
}

export type WhereIAm = ReturnType<typeof useWhereIAm>;
