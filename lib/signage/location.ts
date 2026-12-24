/**
 * Location helpers for the legacy signage display.
 *
 * Someone's own choice wins. Without one, a browser that already may share its
 * location is asked for it, and the guess from `/api/signage/location` covers
 * the wait and everything else, TVs included. That route answers with the home
 * in someone's profile when they have one. A `fallback` location is shown but
 * never persisted, so a display that once failed to detect is retried on the
 * next load.
 */

/** Where a signage location came from. Missing = saved before sources existed. */
export type LocationSource = "manual" | "gps" | "home" | "ip" | "fallback";

export interface SignageLocation {
  lat: number;
  lon: number;
  name: string;
  source?: LocationSource;
  /** A guess, because the profile that may hold a home couldn't be read. */
  unsure?: boolean;
}

/** Shown when nothing better is known. Never persisted. */
export const FALLBACK_LOCATION: SignageLocation = {
  lat: -17.8292,
  lon: 31.0522,
  name: "Harare",
  source: "fallback",
};

/**
 * The hard-coded fallback the old location route returned when ipapi.co
 * failed. Displays that got it saved it forever and showed London weather.
 */
const LEGACY_FALLBACK = { lat: 51.5074, lon: -0.1278, name: "London" };

export function isLegacyFallback(location: SignageLocation): boolean {
  return (
    location.lat === LEGACY_FALLBACK.lat &&
    location.lon === LEGACY_FALLBACK.lon &&
    location.name === LEGACY_FALLBACK.name &&
    location.source !== "manual"
  );
}

/**
 * Whether the display should detect its location on load. A manual choice
 * (from the S settings overlay) is sticky. Detected locations (GPS, IP) are
 * refreshed every load, so a display that first saved a city-level IP guess
 * (or a GPS fix without a place name) upgrades once geolocation answers, and
 * follows the display if it moves. Nothing saved, a fallback, or the old
 * London fallback is re-detected too.
 *
 * A location saved before sources existed (no `source`, not London) is kept:
 * it may have been a manual choice, and those stay sticky.
 */
export function shouldRedetect(saved: SignageLocation | null): boolean {
  if (!saved) return true;
  switch (saved.source) {
    case "manual":
      return false;
    case "gps":
    case "home":
    case "ip":
    case "fallback":
      return true;
    default:
      return isLegacyFallback(saved);
  }
}

const DETECTION_RANK: Record<LocationSource, number> = {
  manual: Infinity,
  gps: 3,
  // The same route sends both, so a home taken out of a profile goes away.
  home: 2,
  ip: 2,
  fallback: 1,
};

/**
 * Whether a freshly detected location should replace the current one. A
 * manual choice is never replaced, and a coarser result never replaces a
 * finer one (the IP answer, which arrives first, must not overwrite a saved
 * GPS fix while geolocation is still answering).
 */
export function shouldReplaceLocation(
  current: SignageLocation | null,
  incoming: SignageLocation,
): boolean {
  if (!current || isLegacyFallback(current)) return true;
  if (current.source === "home" && incoming.unsure) return false;
  const currentRank = current.source ? DETECTION_RANK[current.source] : 0;
  const incomingRank = incoming.source ? DETECTION_RANK[incoming.source] : 0;
  return incomingRank >= currentRank;
}

/**
 * What the store may write to localStorage: never a fallback location, nor a
 * home, which belongs to whoever is signed in and not to the browser.
 */
export function persistableLocation(
  location: SignageLocation | null,
): SignageLocation | null {
  if (!location) return null;
  if (location.source === "fallback" || location.source === "home") return null;
  if (isLegacyFallback(location)) return null;
  return approximate(location);
}

const toKilometre = (degrees: number) => Math.round(degrees * 100) / 100;

/**
 * Two decimals is about a kilometre: enough for the weather and the sunset, and
 * not enough to find a child's home.
 */
export function approximate(location: SignageLocation): SignageLocation {
  return {
    ...location,
    lat: toKilometre(location.lat),
    lon: toKilometre(location.lon),
  };
}

function parseCoordinate(
  value: string | undefined,
  limit: number,
): number | undefined {
  if (!value?.trim()) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined;
}

/** The point that an address asks about, rounded, or null when it isn't one. */
export function pointFrom(
  query: URLSearchParams,
): Pick<SignageLocation, "lat" | "lon"> | null {
  const lat = parseCoordinate(query.get("lat") ?? undefined, 90);
  const lon = parseCoordinate(query.get("lon") ?? undefined, 180);
  if (lat === undefined || lon === undefined) return null;
  return { lat: toKilometre(lat), lon: toKilometre(lon) };
}

/** Where Cloudflare places a request (`request.geo` under vinext). */
export interface RequestGeo {
  city?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
}

/**
 * Returns the fallback when the coordinates are missing or invalid, as they
 * are in local development.
 */
export function locationFromGeo(geo: RequestGeo | undefined): SignageLocation {
  const lat = parseCoordinate(geo?.latitude, 90);
  const lon = parseCoordinate(geo?.longitude, 180);
  if (lat === undefined || lon === undefined) return FALLBACK_LOCATION;

  const name = geo?.city || geo?.country || "Your location";
  return approximate({ lat, lon, name, source: "ip" });
}
