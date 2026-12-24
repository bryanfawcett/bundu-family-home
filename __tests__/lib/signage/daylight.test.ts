import { clockDisagrees, lightAt, sunAt } from "@/lib/signage/daylight";

const HARARE = { lat: -17.83, lon: 31.05, source: "manual" };
const SINGAPORE = { lat: 1.35, lon: 103.82, source: "manual" };
const LONDON = { lat: 51.51, lon: -0.13, source: "manual" };

/** Hours ahead of UTC that the device's clock is set to. */
function clockAt(utc: string, hours: number): Date {
  const now = new Date(utc);
  jest.spyOn(now, "getTimezoneOffset").mockReturnValue(-hours * 60);
  return now;
}

// Published sunrise and sunset, when the top of the sun touches the horizon.
it.each([
  ["Harare sunrise", HARARE, "2026-12-24T03:21:00Z", true],
  ["Harare sunset", HARARE, "2026-12-24T16:30:00Z", false],
  ["Singapore sunrise", SINGAPORE, "2026-12-23T23:02:00Z", true],
  ["Singapore sunset", SINGAPORE, "2026-12-24T11:05:00Z", false],
  ["London sunrise", LONDON, "2026-12-24T08:05:00Z", true],
  ["London sunset", LONDON, "2026-12-24T15:56:00Z", false],
])("finds the %s", (_, place, utc, rising) => {
  const sun = sunAt(new Date(utc), place);
  expect(Math.abs(sun.height + 0.83)).toBeLessThan(0.6);
  expect(sun.rising).toBe(rising);
});

it("gives cousins in different places their own light at one moment", () => {
  const now = new Date("2026-12-24T10:00:00Z");
  expect(lightAt(now, HARARE)).toBe("day");
  const later = new Date("2026-12-24T16:30:00Z");
  expect(lightAt(later, HARARE)).toBe("dusk");
  expect(lightAt(later, SINGAPORE)).toBe("night");
  expect(lightAt(new Date("2026-12-24T03:21:00Z"), HARARE)).toBe("dawn");
});

it("copes with a day when the sun never rises, or never sets", () => {
  const tromso = { lat: 69.65, lon: 18.96, source: "manual" };
  expect(lightAt(new Date("2026-12-21T00:00:00Z"), tromso)).toBe("night");
  expect(lightAt(new Date("2026-12-21T10:40:00Z"), tromso)).not.toBe("day");
  expect(lightAt(new Date("2026-06-21T11:00:00Z"), tromso)).toBe("day");
});

it.each([null, { lat: -17.83, lon: 31.05, source: "fallback" }])(
  "goes by the clock when the place is not known (%o)",
  (place) => {
    // Midday and midnight in New York, five hours behind.
    expect(lightAt(clockAt("2026-12-24T17:00:00Z", -5), place)).toBe("day");
    expect(lightAt(clockAt("2026-12-24T05:00:00Z", -5), place)).toBe("night");
  },
);

it("doubts an internet guess on the other side of the world", () => {
  // A television in Harare whose connection comes out in New York.
  const guess = { lat: 40.71, lon: -74.01, source: "ip" };
  const night = clockAt("2026-12-24T21:00:00Z", 2);
  expect(clockDisagrees(night, guess)).toBe(true);
  expect(lightAt(night, guess)).toBe("night");
  // Someone's own choice stands, whatever the clock says.
  expect(clockDisagrees(night, { ...guess, source: "manual" })).toBe(false);
});

it("trusts a guess where one clock covers a wide country", () => {
  const urumqi = { lat: 43.8, lon: 87.6, source: "ip" };
  expect(clockDisagrees(clockAt("2026-12-24T04:00:00Z", 8), urumqi)).toBe(
    false,
  );
  // Across the date line, 13 hours ahead is the same as 11 behind.
  const samoa = { lat: -13.8, lon: -171.8, source: "ip" };
  expect(clockDisagrees(clockAt("2026-12-24T04:00:00Z", 13), samoa)).toBe(
    false,
  );
});
