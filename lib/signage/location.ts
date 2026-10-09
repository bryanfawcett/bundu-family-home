/**
 * Location helpers for the legacy signage display.
 *
 * Detection order on the display: browser geolocation (when the permission is
 * granted or can be asked for) wins, and the IP location from
 * `/api/signage/location` (Vercel's request geo headers) covers the wait and
 * the denied case. A `fallback` location is shown but never persisted, so a
 * display that once failed to detect is retried on the next load.
 */

/** Where a signage location came from. Missing = saved before sources existed. */
export type LocationSource = "manual" | "gps" | "ip" | "fallback";

export interface SignageLocation {
  lat: number;
  lon: number;
  name: string;
  source?: LocationSource;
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
  const currentRank = current.source ? DETECTION_RANK[current.source] : 0;
  const incomingRank = incoming.source ? DETECTION_RANK[incoming.source] : 0;
  return incomingRank >= currentRank;
}

/** What the store may write to localStorage: never a fallback location. */
export function persistableLocation(
  location: SignageLocation | null,
): SignageLocation | null {
  if (!location || location.source === "fallback") return null;
  if (isLegacyFallback(location)) return null;
  return location;
}

function parseCoordinate(
  value: string | null,
  limit: number,
): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined;
}

function decodeHeader(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value).trim() || undefined;
  } catch {
    return value.trim() || undefined;
  }
}

/**
 * Reads Vercel's request geo headers (`x-vercel-ip-latitude`,
 * `x-vercel-ip-longitude`, `x-vercel-ip-city`, `x-vercel-ip-country`). The
 * city is URI-encoded by Vercel. Returns the fallback when the coordinates
 * are missing or invalid (local dev, non-Vercel hosts).
 */
export function locationFromGeoHeaders(headers: {
  get(name: string): string | null;
}): SignageLocation {
  const lat = parseCoordinate(headers.get("x-vercel-ip-latitude"), 90);
  const lon = parseCoordinate(headers.get("x-vercel-ip-longitude"), 180);
  if (lat === undefined || lon === undefined) return FALLBACK_LOCATION;

  const city = decodeHeader(headers.get("x-vercel-ip-city"));
  const country = decodeHeader(headers.get("x-vercel-ip-country"));
  const name = city
    ? country
      ? `${city}, ${country}`
      : city
    : (country ?? "Your location");

  return { lat, lon, name, source: "ip" };
}
