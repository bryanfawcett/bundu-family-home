// The screen's own settings, kept in this browser (a wall display is one
// browser): the clock format, the currency, which parts show, and a
// location chosen by hand. A detected location is never kept: the screen
// detects it again each time, and the Harare default is only ever shown
// (owner, P2). Device profiles through the Nyuchi API replace this when
// pairing lands (mukoko-home#24).

export interface Place {
  lat: number;
  lon: number;
  name: string | null;
  country: string | null;
  /** manual (settings), gps (this browser), request (the network), default. */
  source: "manual" | "gps" | "request" | "default";
}

export interface Settings {
  clock: "12h" | "24h";
  /** Night mode: after local sunset, on the 22:00–06:00 schedule, or off. */
  night: "auto" | "schedule" | "off";
  /** ISO 4217, or "" to follow the location. */
  currency: string;
  show: { weather: boolean; news: boolean; markets: boolean };
  /** Only ever a manual choice. */
  location: Place | null;
}

const KEY = "mukoko-home:signage:v1";

export const DEFAULTS: Settings = {
  clock: "12h",
  night: "auto",
  currency: "",
  show: { weather: true, news: true, markets: true },
  location: null,
};

function validPlace(p: unknown): Place | null {
  if (!p || typeof p !== "object") return null;
  const v = p as Record<string, unknown>;
  const lat = Number(v.lat);
  const lon = Number(v.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  // Anything but a manual choice is detected again, never kept.
  if (v.source !== "manual") return null;
  return {
    lat,
    lon,
    name: typeof v.name === "string" ? v.name.slice(0, 80) : null,
    country:
      typeof v.country === "string" && /^[A-Z]{2}$/.test(v.country)
        ? v.country
        : null,
    source: "manual",
  };
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<
      string,
      unknown
    >;
    const show = (raw.show ?? {}) as Record<string, unknown>;
    return {
      clock: raw.clock === "24h" ? "24h" : "12h",
      night:
        raw.night === "schedule" || raw.night === "off" ? raw.night : "auto",
      currency:
        typeof raw.currency === "string" && /^[A-Z]{3}$/.test(raw.currency)
          ? raw.currency
          : "",
      show: {
        weather: show.weather !== false,
        news: show.news !== false,
        markets: show.markets !== false,
      },
      location: validPlace(raw.location),
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveSettings(s: Settings): void {
  try {
    // A detected place never reaches storage.
    const location = s.location?.source === "manual" ? s.location : null;
    localStorage.setItem(KEY, JSON.stringify({ ...s, location }));
  } catch {
    // Private mode or full storage: the choice lasts until reload.
  }
}

/** `lat=&lon=` for a place, for the located BFF routes. */
export const pointQuery = (p: Place) =>
  `lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}`;

/**
 * The markets widget's query: the currency chosen in settings, else the
 * place's country (the BFF picks its currency), else none.
 */
export function marketsQuery(s: Settings, place: Place | null): string {
  if (s.currency) return `currency=${s.currency}`;
  return place?.country ? `country=${place.country}` : "";
}
