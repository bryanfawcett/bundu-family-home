/**
 * What the light is like where a device is, from the height of the sun there.
 * The Apple TV app uses this file too, so it can't use anything of a browser's.
 */

export const LIGHTS = ["dawn", "day", "dusk", "night"] as const;
export type Light = (typeof LIGHTS)[number];

export interface Place {
  lat: number;
  lon: number;
  /** Missing on a place saved long ago. "fallback" is a guess at nothing. */
  source?: string;
}

/** Below this the sky is dark, and above the other the colours are gone. */
const DARK_BELOW = -6;
const DAY_ABOVE = 6;

/** Hours that a clock may differ from the sun: China keeps one time throughout. */
const MAX_CLOCK_DRIFT = 3.5;

const RAD = Math.PI / 180;

/**
 * The sun's height above the horizon in degrees, and whether it is rising.
 * It is right to about a degree, which is a few minutes.
 */
export function sunAt(
  now: Date,
  { lat, lon }: Pick<Place, "lat" | "lon">,
): { height: number; rising: boolean } {
  const days = now.getTime() / 86_400_000 - 10_957.5; // since noon on 1 January 2000
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const mean = 280.459 + 0.98564736 * days;
  const along =
    (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(along));
  const ascension = Math.atan2(
    Math.cos(tilt) * Math.sin(along),
    Math.cos(along),
  );
  const sidereal = (280.46062 + 360.98564737 * days + lon) * RAD;
  const hour = sidereal - ascension;
  const height = Math.asin(
    Math.sin(lat * RAD) * Math.sin(declination) +
      Math.cos(lat * RAD) * Math.cos(declination) * Math.cos(hour),
  );
  return { height: height / RAD, rising: Math.sin(hour) < 0 };
}

/** Hours ahead of UTC that this device's clock is set to. */
const clockHours = (now: Date) => -now.getTimezoneOffset() / 60;

/**
 * Whether an internet guess can't be right, because the device's own clock is
 * set for another part of the world. Someone's own choice is never doubted.
 */
export function clockDisagrees(now: Date, place: Place): boolean {
  return place.source === "ip" && isFarFromClock(clockHours(now), place);
}

/** Whether a clock this many hours ahead of UTC can't belong to this place. */
export function isFarFromClock(
  hours: number,
  { lon }: Pick<Place, "lon">,
): boolean {
  const apart = Math.abs(hours - lon / 15) % 24;
  return Math.min(apart, 24 - apart) > MAX_CLOCK_DRIFT;
}

/** Whether this device's own clock could be the one at this place. */
export const couldBeHere = (place: Pick<Place, "lon">, now = new Date()) =>
  !isFarFromClock(clockHours(now), place);

/** With no place to go by, the clock says how far round the world it is. */
const placeFromClock = (now: Date) => ({ lat: 0, lon: clockHours(now) * 15 });

export function lightAt(now: Date, place: Place | null): Light {
  const known =
    place && place.source !== "fallback" && !clockDisagrees(now, place);
  const { height, rising } = sunAt(now, known ? place : placeFromClock(now));
  if (height < DARK_BELOW) return "night";
  if (height > DAY_ABOVE) return "day";
  return rising ? "dawn" : "dusk";
}
