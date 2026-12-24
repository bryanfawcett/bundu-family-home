import type { Headline, SignInCode, Weather } from "./api";
import type { Place } from "./preferences";

/**
 * True only in the `sample` build, which shows made-up data. It is for trying
 * every screen on a simulator without a family's account.
 */
export const SAMPLE = process.env.EXPO_PUBLIC_SAMPLE === "1";

/** Long enough to look at the sign-in screen, which then opens on its own. */
const CHECKS_BEFORE_APPROVAL = 5;
let checks = 0;

export const sampleSignedIn = () => checks >= CHECKS_BEFORE_APPROVAL;

export const sampleCode: SignInCode = {
  userCode: "ABCD-2345",
  verificationUri: "https://example.com/device",
  verificationUriComplete: "https://example.com/device?user_code=ABCD-2345",
  interval: 5,
};

export function samplePoll(): string {
  checks += 1;
  return sampleSignedIn() ? "signed_in" : "pending";
}

export function sampleSignOut() {
  checks = 0;
}

export const samplePlace: Place = { lat: -17.83, lon: 31.05, name: "Harare" };

export const sampleHeadlines: Headline[] = [
  {
    title: "Sample headline about the first summer rain",
    source: "Sample",
    region: "ZW",
  },
  {
    title: "Sample headline about a school science fair",
    source: "Sample",
    region: "SG",
  },
  {
    title:
      "Sample headline that is long enough to need more than one line on the screen",
    source: "Sample",
    region: "US",
  },
];

const day = (
  date: string,
  name: string,
  code: number,
  condition: string,
  high: number,
  low: number,
) => ({ date, day: name, code, condition, high, low });

export const sampleWeather: Weather = {
  current: { temp: 26, code: 2, condition: "Partly cloudy" },
  daily: [
    day("2026-12-24", "Thu", 2, "Partly cloudy", 28, 17),
    day("2026-12-25", "Fri", 0, "Clear", 30, 17),
    day("2026-12-26", "Sat", 95, "Thunderstorm", 26, 18),
    day("2026-12-27", "Sun", 61, "Rain", 24, 16),
    day("2026-12-28", "Mon", 3, "Cloudy", 27, 16),
  ],
};
