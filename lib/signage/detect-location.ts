import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import {
  approximate,
  FALLBACK_LOCATION,
  type SignageLocation,
} from "./location";
import { isTvApp } from "./tv-app";

/** Adds the device's own time zone, which can put a guess right. */
export function withTimeZone(path: string): string {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return timeZone ? `${path}?tz=${encodeURIComponent(timeZone)}` : path;
}

/** Browsers can say where they are. The apps never ask. */
export const canLocate = () =>
  typeof navigator !== "undefined" && "geolocation" in navigator && !isTvApp();

/** Whether someone here has already said yes, so that asking shows nothing. */
async function alreadyAllowed(): Promise<boolean> {
  if (!canLocate()) return false;
  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state === "granted";
  } catch {
    return false;
  }
}

async function placeName(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(`/api/signage/places?lat=${lat}&lon=${lon}`);
    if (res.ok) {
      const { name } = (await res.json()) as { name: string | null };
      if (name) return name;
    }
  } catch {
    // The weather and the sun go by the position, not the name.
  }
  return "Your area";
}

/** The browser said no, or someone did. */
export class NotAllowedError extends Error {}

/**
 * Where the browser says it is. This can make it ask, so call it when someone
 * has tapped for it.
 */
export async function locateHere(): Promise<SignageLocation> {
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) =>
        reject(
          error.code === 1 // PERMISSION_DENIED
            ? new NotAllowedError(error.message)
            : new Error(error.message),
        ),
      {
        enableHighAccuracy: false,
        timeout: SIGNAGE_CONFIG.GPS_TIMEOUT_MS,
        maximumAge: SIGNAGE_CONFIG.GPS_MAX_AGE_MS,
      },
    ),
  );
  if (coords.accuracy > SIGNAGE_CONFIG.GPS_MAX_ERROR_M) {
    throw new Error("Too rough to be better than a guess");
  }
  // Rounded before anything is kept, or sent to find the name.
  const { lat, lon } = approximate({
    lat: coords.latitude,
    lon: coords.longitude,
    name: "",
  });
  return { lat, lon, name: await placeName(lat, lon), source: "gps" };
}

async function guessLocation(): Promise<SignageLocation> {
  try {
    const res = await fetch(withTimeZone("/api/signage/location"), {
      cache: "no-store",
    });
    if (res.ok) {
      const loc = (await res.json()) as SignageLocation;
      if (Number.isFinite(loc?.lat) && Number.isFinite(loc?.lon) && loc.name) {
        return loc;
      }
    }
  } catch {
    // Fall through to the fallback.
  }
  return FALLBACK_LOCATION;
}

/**
 * Finds the display's place without asking anyone anything. A guess fills the
 * screen first; a browser that may already share its location then replaces it.
 */
export async function detectSignageLocation(
  onLocation: (location: SignageLocation) => void,
): Promise<void> {
  let located = false;

  const browser = (async () => {
    if (!(await alreadyAllowed())) return;
    try {
      const here = await locateHere();
      located = true;
      onLocation(here);
    } catch {
      // The guess stands.
    }
  })();

  const guess = guessLocation().then((loc) => {
    if (!located) onLocation(loc);
  });

  await Promise.all([browser, guess]);
}
