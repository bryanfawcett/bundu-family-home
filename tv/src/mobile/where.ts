import {
  approximate,
  type SignageLocation,
} from "../../../lib/signage/location.ts";

/** Rougher than this, the home address or the guess is as good. */
const MAX_ERROR_M = 25_000;

/** What the device's position means to the app: rounded to about 1 km. */
export function placeAt(
  coords:
    | { latitude: number; longitude: number; accuracy: number | null }
    | undefined,
): SignageLocation | null {
  if (!coords || (coords.accuracy ?? 0) > MAX_ERROR_M) return null;
  return approximate({
    lat: coords.latitude,
    lon: coords.longitude,
    name: "Where you are",
    source: "gps",
  });
}

export const sameSpot = (
  one: SignageLocation | null,
  other: SignageLocation | null,
) => one?.lat === other?.lat && one?.lon === other?.lon;
