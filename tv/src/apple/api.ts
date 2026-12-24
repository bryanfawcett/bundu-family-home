import type { FamilyRoomView } from "../../../lib/family/messages";
import { pictureUrl, type SavedTheme } from "../../../lib/family-themes/theme";
import {
  approximate,
  shouldReplaceLocation,
} from "../../../lib/signage/location";
import { HOME_ORIGIN } from "../home";
import { openRoom } from "../seal";
import { LOCKED_SAMPLE, SAMPLE_PERSON, withZoe } from "../seal/sample";
import { MESSAGES_SHOWN, type FamilyRoom } from "./family";
import { isPlace, type Place } from "./preferences";
import * as sample from "./sample";

const TIMEOUT_MS = 15_000;

/** This TV has no family, or its sign-in has ended. */
export class SignedOutError extends Error {
  override name = "SignedOutError";
}

async function getJson(url: string, init?: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (response.status === 401) throw new SignedOutError();
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The family home's own API. Apple TV keeps its sign-in cookies, which scripts
 * can't read, exactly as a browser does.
 */
const home = (path: string, method = "GET") =>
  getJson(`${HOME_ORIGIN}${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
  });

export interface SignInCode {
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  interval: number;
}

export async function startSignIn(): Promise<SignInCode> {
  if (sample.SAMPLE) return sample.sampleCode;
  return home("/api/auth/device", "POST");
}

export async function pollSignIn(): Promise<string> {
  if (sample.SAMPLE) return sample.samplePoll();
  return String((await home("/api/auth/device/poll", "POST")).status);
}

export async function signOut() {
  if (sample.SAMPLE) return sample.sampleSignOut();
  await home("/api/auth/sign-out", "POST");
  lastPlace = null;
}

/** The device's own time zone, which can put a guess of its place right. */
const timeZone = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone ? `?tz=${encodeURIComponent(zone)}` : "";
};

/** Only while the app is open, and only for whoever is signed in. */
let lastPlace: Place | null = null;

/** Where the TV is. It also tells whether the TV is signed in, and renews that. */
export async function fetchPlace(): Promise<Place> {
  if (sample.SAMPLE) {
    if (sample.sampleSignedIn()) return sample.samplePlace;
    throw new SignedOutError();
  }
  let place: unknown;
  try {
    place = await home(`/api/signage/location${timeZone()}`);
  } catch (error) {
    if (error instanceof SignedOutError) lastPlace = null;
    throw error;
  }
  if (!isPlace(place)) throw new Error("The family home sent no place");
  // A home that is known outlasts a moment when the profile can't be read.
  if (!place.unsure || shouldReplaceLocation(lastPlace, place)) {
    lastPlace = place;
  }
  return lastPlace ?? place;
}

export interface Headline {
  title: string;
  source: string;
  region: "ZW" | "US" | "SG";
}

export async function fetchNews(): Promise<Headline[]> {
  if (sample.SAMPLE) return sample.sampleHeadlines;
  return (await home("/api/signage/news")).headlines;
}

let lockedRoom: FamilyRoomView = {
  ...sample.sampleRoom,
  sealedFor: SAMPLE_PERSON,
  me: {
    ...sample.sampleRoom.me,
    id: SAMPLE_PERSON,
    isGuardian: false,
    canWrite: true,
  },
  chat: [],
  hasEarlierChat: false,
  members: [],
};

/** The family's chat and message board, as this TV's person may see them. */
export async function fetchFamilyRoom(): Promise<FamilyRoom> {
  if (LOCKED_SAMPLE) {
    lockedRoom = await withZoe(lockedRoom);
    return openRoom(lockedRoom);
  }
  if (sample.SAMPLE) return sample.sampleRoom;
  return openRoom(
    (await home(`/api/family/messages?chat=${MESSAGES_SHOWN}`)).data,
  );
}

/** The themes this family has uploaded. */
export async function fetchThemes(): Promise<SavedTheme[]> {
  if (sample.SAMPLE) return sample.sampleThemes;
  return (await home("/api/themes")).themes;
}

/** Apple TV sends the family's sign-in with a picture, as with any request. */
export const familyPicture = (version: string, picture: number) =>
  sample.SAMPLE
    ? sample.samplePictures[picture]
    : { uri: HOME_ORIGIN + pictureUrl(version, picture) };

export interface Weather {
  current: { temp: number; code: number; condition: string };
  daily: {
    date: string;
    day: string;
    code: number;
    condition: string;
    high: number;
    low: number;
  }[];
}

export async function fetchWeather({ lat, lon }: Place): Promise<Weather> {
  if (sample.SAMPLE) return sample.sampleWeather;
  return home(`/api/signage/weather?lat=${lat}&lon=${lon}`);
}

export type Town = Pick<Place, "lat" | "lon" | "name">;

/** The biggest towns in this TV's country, to pick from with the remote. */
export async function fetchTowns(): Promise<Town[]> {
  if (sample.SAMPLE) return sample.sampleTowns;
  return home(`/api/signage/towns${timeZone()}`);
}

export interface OwnPlaces {
  home: Town | null;
  work: Town | null;
}

/** The home and work in the profile of whoever is signed in here. */
export async function fetchOwnPlaces(): Promise<OwnPlaces> {
  if (sample.SAMPLE) return sample.sampleOwnPlaces;
  return home("/api/signage/own-places");
}

/** Suburbs and towns by that name, as the site finds them. */
export async function findPlaces(words: string): Promise<Town[]> {
  if (sample.SAMPLE) return sample.sampleTowns;
  return home(`/api/signage/places?q=${encodeURIComponent(words)}`);
}

/** What the place at a position is called, or null. */
export async function fetchPlaceName({
  lat,
  lon,
}: Pick<Place, "lat" | "lon">): Promise<string | null> {
  // The sample says where it thinks it is, to check it on a simulator.
  if (sample.SAMPLE) return `Near ${lat}, ${lon}`;
  return (await home(`/api/signage/places?lat=${lat}&lon=${lon}`)).name;
}

/** Someone's own choice, which a guess never replaces. */
export const chosenPlace = ({ name, lat, lon }: Town): Place =>
  approximate({ name: name.split(", ")[0], lat, lon, source: "manual" });
