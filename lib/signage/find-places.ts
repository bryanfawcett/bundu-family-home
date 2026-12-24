import { logger } from "@/lib/utils/logger";
import { pointFrom, type RequestGeo } from "./location";
import { searchTowns } from "./mukoko-weather";

export interface Town {
  name: string;
  lat: number;
  lon: number;
}

const TIMEOUT_MS = 5_000;
const DAY_S = 24 * 60 * 60;
/** Degrees each way that count as near, when a name has many places. */
const NEAR = 3;

interface Found {
  category: string;
  lat: string;
  lon: string;
  display_name: string;
}

/** Asked for the device, with nothing about who is asking. */
async function askOpenStreetMap(
  words: string,
  geo: RequestGeo | undefined,
  cached: boolean,
): Promise<Found[]> {
  const query = new URLSearchParams({
    q: words,
    format: "jsonv2",
    limit: "10",
    layer: "address",
    "accept-language": "en",
  });
  if (geo?.latitude && geo.longitude) {
    // To the nearest degree, about 100 km, so it says only which region.
    const lat = Math.round(Number(geo.latitude));
    const lon = Math.round(Number(geo.longitude));
    query.set(
      "viewbox",
      [lon - NEAR, lat + NEAR, lon + NEAR, lat - NEAR].join(),
    );
  }
  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${query}`,
    {
      // Their rules: say which app is asking, and keep the answers a while.
      headers: { "User-Agent": "Bundu Family (https://home.bundu.family)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cf: cached
        ? { cacheEverything: true, cacheTtlByStatus: { "200-299": DAY_S } }
        : { cacheTtl: 0 },
    } as RequestInit,
  );
  if (!response.ok) throw new Error(`OpenStreetMap: ${response.status}`);
  return response.json();
}

/** OpenStreetMap knows suburbs, which Mukoko Weather's own search doesn't. */
async function searchOpenStreetMap(
  words: string,
  geo: RequestGeo | undefined,
): Promise<Town[]> {
  return (await askOpenStreetMap(words, geo, true))
    .filter(({ category }) => ["place", "boundary"].includes(category))
    .map(({ lat, lon, display_name }) => {
      const parts = display_name.split(", ");
      // "Springfield, Illinois, United States" tells two towns apart; a
      // postcode doesn't.
      const area = parts.slice(1).filter((part) => !/\d/.test(part));
      return {
        name: [...new Set([parts[0], ...area.slice(-2)])].join(", "),
        lat: Number(lat),
        lon: Number(lon),
      };
    });
}

/** A word that says which house: "12", "4B", "No.", "Flat". */
const HOUSE =
  /^(#?\d+[a-z]?([/-]\d+[a-z]?)?|no\.?|flat|unit|apartment|apt\.?|stand|house|block|floor)$/i;

/**
 * Roughly where a written address is, rounded to about a kilometre, or null.
 * Only the street and the town are asked about, never the house, and the
 * question is not kept.
 */
export async function findAddress(
  address: string,
  geo: RequestGeo | undefined,
): Promise<Pick<Town, "lat" | "lon"> | null> {
  const parts = address
    .split(/[,\n]+/)
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .filter((word) => !HOUSE.test(word))
        .join(" "),
    )
    .filter(Boolean);
  try {
    // A small street is often not on the map, but its suburb is.
    for (const words of new Set([
      parts.join(", "),
      parts.slice(1).join(", "),
    ])) {
      if (!words) continue;
      const found = (await askOpenStreetMap(words, geo, false)).find(
        ({ category }) => ["place", "boundary", "highway"].includes(category),
      );
      if (found)
        return pointFrom(
          new URLSearchParams({ lat: found.lat, lon: found.lon }),
        );
    }
  } catch {
    // Not why: an error could repeat the address.
    logger.warn("An address could not be looked up");
  }
  return null;
}

/** Towns and suburbs by a typed name, the ones near the device first. */
export async function findPlaces(
  words: string,
  geo: RequestGeo | undefined,
): Promise<Town[]> {
  let places: Town[] = [];
  let failed = false;
  try {
    places = await searchOpenStreetMap(words, geo);
  } catch (error) {
    failed = true;
    logger.warn("OpenStreetMap did not answer", { error: String(error) });
  }
  // Its failure is the caller's only when nothing else has answered.
  if (places.length === 0) {
    places = await searchTowns(words).catch((error) => {
      if (failed) throw error;
      return [];
    });
  }
  return places
    .filter(
      (one, i) => places.findIndex((other) => other.name === one.name) === i,
    )
    .slice(0, 6);
}
