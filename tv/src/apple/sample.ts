import type { SavedTheme } from "../../../lib/family-themes/theme";
import { sunAt } from "../../../lib/signage/daylight";
import type { FamilyRoom } from "./family";
import type { Headline, OwnPlaces, SignInCode, Weather } from "./api";
import type { Place } from "./preferences";

/**
 * True only in the `sample` build, which shows made-up data. It is for trying
 * every screen on a simulator without a family's account.
 */
export const SAMPLE = !!process.env.EXPO_PUBLIC_SAMPLE;

/** The `store` build's made-up family reads well in the app stores' pictures. */
export const STORE = process.env.EXPO_PUBLIC_SAMPLE === "store";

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

export const samplePlace: Place = {
  lat: -17.83,
  lon: 31.05,
  name: "Harare",
  source: "ip",
};

export const sampleOwnPlaces: OwnPlaces = {
  home: { name: "Home", lat: -17.79, lon: 31.05 },
  work: { name: "Work", lat: -17.83, lon: 31.05 },
};

/** Where on the equator the sun is nearest this height at the moment. */
function sunPlace(name: string, height: number, rising: boolean) {
  const now = new Date();
  const apart = (lon: number) => {
    const sun = sunAt(now, { lat: 0, lon });
    return Math.abs(sun.height - height) + (sun.rising === rising ? 0 : 360);
  };
  const lons = Array.from({ length: 3600 }, (_, i) => i / 10 - 180);
  const lon = lons.reduce((a, b) => (apart(b) < apart(a) ? b : a));
  return { name, lat: 0, lon };
}

/** Made-up towns in every light, and one where dusk ends in two minutes. */
const testTowns = [
  sunPlace("Dawn town", -3, true),
  sunPlace("Day town", 40, true),
  sunPlace("Dusk town", 3, false),
  sunPlace("Night town", -40, false),
  sunPlace("Last light", -5.5, false),
  ...["Harare", "Bulawayo", "Chitungwiza", "Mutare", "Gweru", "Kwekwe"].map(
    (name, i) => ({ name, lat: -17.83 - i / 2, lon: 31.05 - i / 2 }),
  ),
];

/** The same lights, in the same order, under the names of real towns. */
export const sampleTowns = STORE
  ? ["Mutare", "Bulawayo", "Harare", "Gweru"].map((name, i) => ({
      ...testTowns[i]!,
      name,
    }))
  : testTowns;

const testHeadlines: Headline[] = [
  {
    title: "Sample headline about the first summer rain",
    source: "Sample",
    region: "ZW",
  },
  {
    region: "ZW",
    title: "Sample headline about a new library that opens in the new year",
    source: "Sample",
  },
  {
    region: "ZW",
    title: "Sample headline about cricket",
    source: "Sample",
  },
  {
    region: "ZW",
    title:
      "Sample headline about mangoes, which are early and very sweet this summer",
    source: "Sample",
  },
  {
    region: "ZW",
    title: "Sample headline that is one too many",
    source: "Sample",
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

export const sampleHeadlines: Headline[] = STORE
  ? [
      "First summer rain reaches the valley",
      "New library opens its doors in January",
      "School science fair draws a record crowd",
      "Mangoes are early and very sweet this year",
    ].map((title) => ({ title, source: "Sample News", region: "ZW" }))
  : testHeadlines;

/** Real ids have plain letters only, which the locked chat relies on. */
const idOf = (name: string) => (name === "Zoë" ? "zoe" : name);

const said = (
  hour: number,
  name: string,
  text: string,
  kind: "chat" | "notice" = "chat",
) => ({
  id: `${kind}-${hour}`,
  kind,
  text,
  dateCreated: `2026-12-24T${String(hour).padStart(2, "0")}:15:00Z`,
  author: { id: idOf(name), name },
});

/** More than fits, with one message long enough to be cut. */
const testRoom: FamilyRoom = {
  me: { joined: true, isWaiting: false },
  chat: [
    said(1, "Tariro", "This sample message is too old to fit on the TV"),
    said(2, "Nomsa", "Good morning everyone"),
    said(3, "Kuda", "Who is awake?"),
    said(4, "Tariro", "Me! 🥞 Crêpes with jalapeño, señor?"),
    said(5, "Zoë", "Save one for me please"),
    said(
      7,
      "Nomsa",
      "Sample message that goes on and on, about the drive, the rain on the road, the goats we stopped for, the song we sang four times, and everything else that happened before lunch today and yesterday",
    ),
    said(8, "Zoë", "À bientôt 👨‍👩‍👧‍👦 ❤️ Łódź, Ọjọ́, ŵ"),
  ],
  notices: [said(6, "Gogo", "Lunch is at one o'clock on Friday", "notice")],
  circle: ["Zoë", "Gogo", "Kuda", "Nomsa", "Tariro"].map((name) => ({
    id: idOf(name),
    name,
  })),
};

const ago = (minutes: number, name: string, text: string) => ({
  ...said(0, name, text),
  id: `ago-${minutes}`,
  dateCreated: new Date(Date.now() - minutes * 60_000).toISOString(),
});

export const sampleRoom: FamilyRoom = STORE
  ? {
      ...testRoom,
      chat: [
        ago(95, "Kuda", "Who is bringing the drum? 🥁"),
        ago(80, "Tariro", "I am! And the mangoes"),
        ago(42, "Nomsa", "We are past the bridge, two hours to go"),
        ago(18, "Zoë", "Save me a place by the fire"),
        ago(6, "Gogo", "The fire is lit. Drive slowly ❤️"),
      ],
    }
  : testRoom;

/** An uploaded theme, with pictures that the app already carries. */
export const samplePictures = [
  require("../../../public/themes/african-christmas/sky.webp"),
  require("../../../public/themes/african-christmas/land.webp"),
  require("../../../public/themes/african-christmas/elephant.webp"),
  require("../../../public/themes/african-christmas/cloud-left.webp"),
  require("../../../public/themes/african-christmas/village.webp"),
];

const testThemes: SavedTheme[] = [
  {
    id: "sample",
    version: "sample",
    theme: {
      name: "Sample theme with a long name",
      colours: {
        night: "#1a0033",
        sky: ["#1a0033", "#4527a0"],
        text: "#dfc8f2",
        highlight: "#ffd740",
      },
      layers: [
        { picture: 0, at: [0, 0], size: [1920, 1080] },
        { picture: 3, at: [900, 339], size: [542, 285], move: "drift" },
        { picture: 1, at: [0, 542], size: [1920, 538] },
        {
          picture: 4,
          at: [1390, 680],
          size: [441, 211],
          move: "sway",
          when: ["dusk", "night"],
        },
        {
          picture: 2,
          at: [700, 716],
          size: [240, 156],
          drawings: 16,
          beat: 2.5,
          copies: 3,
          spread: [500, 60],
        },
      ],
      movements: {},
      countdown: { month: 1, day: 16, to: "school", greeting: "School today" },
    },
  },
];

export const sampleThemes = STORE ? [] : testThemes;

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
