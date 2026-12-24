import {
  locationFromGeo,
  type RequestGeo,
  type SignageLocation,
} from "./location";
import timeZones from "./time-zones.json";

type Zone = [country: string, lat: number, lon: number];
const ZONES = timeZones.zones as unknown as Record<string, Zone>;
const OLD_NAMES = timeZones.oldNames as Record<string, string>;

function zoneCalled(timeZone: string): [name: string, zone: Zone] | null {
  const name = Object.hasOwn(OLD_NAMES, timeZone)
    ? OLD_NAMES[timeZone]
    : timeZone;
  return Object.hasOwn(ZONES, name) ? [name, ZONES[name]] : null;
}

/** The country that keeps this time zone, as two letters. */
export function countryOfTimeZone(timeZone: string): string | undefined {
  return zoneCalled(timeZone)?.[1][0];
}

/** What a clock in this time zone shows now, such as "24/12/2026, 15:52". */
function clockIn(timeZone: string, now: Date): string | null {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone,
    }).format(now);
  } catch {
    return null; // A zone newer than this server's list of them.
  }
}

/** Hours ahead of UTC that a clock in this time zone is now. */
export function hoursAhead(timeZone: string, now = new Date()): number | null {
  try {
    const offset = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      timeZoneName: "longOffset",
    })
      .formatToParts(now)
      .find(({ type }) => type === "timeZoneName")?.value;
    // "GMT+05:30", or "GMT" alone.
    const parts = /^GMT(?:([+-])(\d\d):(\d\d))?/.exec(offset ?? "");
    if (!parts) return null;
    const [, sign, hours = 0, minutes = 0] = parts;
    return (sign === "-" ? -1 : 1) * (Number(hours) + Number(minutes) / 60);
  } catch {
    return null; // Not a time zone, or one newer than this server's list.
  }
}

export interface Guess {
  place: SignageLocation;
  /** Two letters, when it is known. */
  country?: string;
}

/**
 * Where a device probably is. Its internet address can belong to another
 * country (a phone roaming, a satellite or company connection), so when no
 * clock in that country shows the device's time, its time zone's main town is
 * the better guess. A shared time proves nothing: many computers call the time
 * in Harare "Johannesburg".
 */
export function guessPlace(
  geo: RequestGeo | undefined,
  timeZone: string | null,
  now = new Date(),
): Guess {
  const byAddress = {
    place: locationFromGeo(geo),
    country: geo?.country,
  };
  const zone = timeZone ? zoneCalled(timeZone) : null;
  if (!zone) return byAddress;

  const [name, [country, lat, lon]] = zone;
  const clock = clockIn(name, now);
  const believable =
    byAddress.place.source !== "fallback" &&
    (country === geo?.country ||
      Object.entries(ZONES).some(
        ([other, [itsCountry]]) =>
          itsCountry === geo?.country && clockIn(other, now) === clock,
      ));
  if (believable || !clock) return byAddress;

  const town = name.split("/").at(-1)!.replaceAll("_", " ");
  return { place: { lat, lon, name: town, source: "ip" }, country };
}
