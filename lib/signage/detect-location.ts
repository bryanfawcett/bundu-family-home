import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { FALLBACK_LOCATION, type SignageLocation } from "./location";

async function geolocationAllowed(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return false;
  }
  try {
    const status = await navigator.permissions?.query({
      name: "geolocation" as PermissionName,
    });
    // "granted" or "prompt": worth asking. "denied": go straight to IP.
    return status?.state !== "denied";
  } catch {
    return true;
  }
}

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: SIGNAGE_CONFIG.GPS_TIMEOUT_MS,
      maximumAge: SIGNAGE_CONFIG.GPS_MAX_AGE_MS,
    }),
  );
}

async function placeName(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=10`,
      {
        signal: AbortSignal.timeout(SIGNAGE_CONFIG.REVERSE_GEOCODE_TIMEOUT_MS),
      },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        address?: Record<string, string | undefined>;
      };
      const a = data.address ?? {};
      const name =
        a.city ?? a.town ?? a.village ?? a.suburb ?? a.county ?? a.state;
      if (name) return name;
    }
  } catch {
    // Name is cosmetic: the weather embed resolves by coordinates.
  }
  return "Current location";
}

async function ipLocation(): Promise<SignageLocation> {
  try {
    const res = await fetch("/api/signage/location", { cache: "no-store" });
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
 * Detects the display's location. The IP location (from the server's geo
 * headers) arrives first and fills the screen; browser geolocation, when it
 * is allowed and answers, replaces it with the precise spot. A permission
 * prompt nobody answers on a TV never blocks the IP result.
 */
export async function detectSignageLocation(
  onLocation: (location: SignageLocation) => void,
): Promise<void> {
  let gpsDelivered = false;

  const gps = (async () => {
    if (!(await geolocationAllowed())) return;
    try {
      const pos = await currentPosition();
      const lat = Number(pos.coords.latitude.toFixed(4));
      const lon = Number(pos.coords.longitude.toFixed(4));
      const name = await placeName(lat, lon);
      gpsDelivered = true;
      onLocation({ lat, lon, name, source: "gps" });
    } catch {
      // Denied, unavailable or timed out: the IP location stands.
    }
  })();

  const ip = ipLocation().then((loc) => {
    if (!gpsDelivered) onLocation(loc);
  });

  await Promise.all([gps, ip]);
}
