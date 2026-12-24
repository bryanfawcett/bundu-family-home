import {
  countdownAt,
  isFireworksHour,
  newYearAt,
  sleepsToNewYear,
} from "@/lib/new-year";

it.each([
  [new Date(2026, 11, 24, 18), "8", "sleeps to 2027"],
  [new Date(2026, 11, 30, 23, 59), "2", "sleeps to 2027"],
  [new Date(2026, 11, 31, 0, 0, 0), "24:00:00", "to 2027"],
  [new Date(2026, 11, 31, 20, 29, 55), "03:30:05", "to 2027"],
  [new Date(2026, 11, 31, 23, 58, 59), "00:01:01", "to 2027"],
  [new Date(2026, 11, 31, 23, 59, 0), "60", "to 2027"],
  [new Date(2026, 11, 31, 23, 59, 59, 900), "1", "to 2027"],
])("counts down at %s", (now, value, label) => {
  expect(countdownAt(now)).toEqual({ value, label });
});

it("greets for the first week, then counts to the next year", () => {
  expect(newYearAt(new Date(2027, 0, 1))).toEqual({
    kind: "greeting",
    year: 2027,
  });
  expect(newYearAt(new Date(2027, 0, 7, 23, 59)).kind).toBe("greeting");
  expect(newYearAt(new Date(2027, 0, 8))).toEqual({
    kind: "countdown",
    year: 2028,
  });
  expect(sleepsToNewYear(new Date(2027, 0, 8))).toBe(358);
});

it("keeps the big fireworks to the first hour of the year", () => {
  expect(isFireworksHour(new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
  expect(isFireworksHour(new Date(2027, 0, 1, 0, 0, 0))).toBe(true);
  expect(isFireworksHour(new Date(2027, 0, 1, 1, 0, 0))).toBe(false);
});
