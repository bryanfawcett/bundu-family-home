import { countryOfTimeZone, guessPlace } from "@/lib/signage/guess-place";

const NOW = new Date("2026-12-24T13:00:00Z");
const geo = (city: string, country: string, lat: number, lon: number) => ({
  city,
  country,
  latitude: String(lat),
  longitude: String(lon),
});
const LONDON = geo("London", "GB", 51.51, -0.13);
const JOHANNESBURG = geo("Johannesburg", "ZA", -26.2, 28.05);

it("goes by the time zone when the address is in a country with another time", () => {
  expect(guessPlace(LONDON, "Africa/Harare", NOW)).toEqual({
    place: { lat: -17.83, lon: 31.05, name: "Harare", source: "ip" },
    country: "ZW",
  });
});

it.each([
  ["agrees", LONDON, "Europe/London", "London"],
  // Windows calls the time all over southern Africa Johannesburg.
  [
    "shows the same time",
    geo("Mutare", "ZW", -19, 32.7),
    "Africa/Johannesburg",
    "Mutare",
  ],
  [
    "is another of the country's",
    geo("Denver", "US", 39.7, -105),
    "America/New_York",
    "Denver",
  ],
  ["is not known", JOHANNESBURG, "Mars/Olympus_Mons", "Johannesburg"],
  ["is missing", JOHANNESBURG, null, "Johannesburg"],
])("keeps the address when the time zone %s", (_why, from, zone, name) => {
  expect(guessPlace(from, zone, NOW).place.name).toBe(name);
});

it("goes by the time zone when the address says nothing", () => {
  expect(guessPlace(undefined, "Asia/Singapore", NOW).place.name).toBe(
    "Singapore",
  );
  expect(guessPlace(undefined, null, NOW).place.source).toBe("fallback");
});

it("knows a time zone by its old name", () => {
  expect(guessPlace(LONDON, "Asia/Calcutta", NOW).place.name).toBe("Kolkata");
  expect(countryOfTimeZone("Europe/Kiev")).toBe("UA");
  expect(countryOfTimeZone("constructor")).toBeUndefined();
});
