import { HOME_ORIGIN } from "../home";
import { isPlace, type Place } from "./preferences";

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

export const startSignIn = (): Promise<SignInCode> =>
  home("/api/auth/device", "POST");

export async function pollSignIn(): Promise<string> {
  return String((await home("/api/auth/device/poll", "POST")).status);
}

export const signOut = () => home("/api/auth/sign-out", "POST");

/** Where the TV is. It also tells whether the TV is signed in, and renews that. */
export async function fetchPlace(): Promise<Place> {
  const place: unknown = await home("/api/signage/location");
  if (!isPlace(place)) throw new Error("The family home sent no place");
  return place;
}

export interface Headline {
  title: string;
  source: string;
  region: "ZW" | "US" | "SG";
}

export async function fetchNews(): Promise<Headline[]> {
  return (await home("/api/signage/news")).headlines;
}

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

export const fetchWeather = ({ lat, lon }: Place): Promise<Weather> =>
  getJson(`https://weather.mukoko.com/api/embed/current?lat=${lat}&lon=${lon}`);

/** Null when there is no place by that name. */
export async function findPlace(name: string): Promise<Place | null> {
  const [found] = await getJson(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&format=json&limit=1`,
  );
  if (!found) return null;
  return {
    lat: Number(found.lat),
    lon: Number(found.lon),
    name: String(found.display_name).split(",")[0],
  };
}
