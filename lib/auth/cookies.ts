import type { NextResponse } from "next/server";
import { OFFERED_COOKIE } from "@/lib/install/links";
import type { Tokens } from "./workos";

export const ACCESS_COOKIE = "family_access";
export const REFRESH_COOKIE = "family_refresh";
/** Holds the secret half of a sign-in in progress; scripts can't read it. */
export const DEVICE_COOKIE = "family_device";
/** Ties a sign-in on WorkOS's page to the browser that started it. */
export const LOGIN_COOKIE = "family_login";
/** Proof that the person has just read a code sent to their email. */
export const ELEVATED_COOKIE = "family_elevated";

/** WorkOS decides when a session ends; the cookie only has to outlive it. */
const SESSION_MAX_AGE = 60 * 60 * 24 * 365;

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

export function setSessionCookies(response: NextResponse, tokens: Tokens) {
  const options = { ...base, path: "/", maxAge: SESSION_MAX_AGE };
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, options);
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, options);
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  response.cookies.delete({ name: ELEVATED_COOKIE, path: SECURITY_PATH });
}

const SECURITY_PATH = "/api/security";

/** Lets this device change how the person signs in, until WorkOS's limit. */
export function setElevatedCookie(
  response: NextResponse,
  elevatedToken: string,
  expiresAt: string,
) {
  response.cookies.set(ELEVATED_COOKIE, elevatedToken, {
    ...base,
    sameSite: "strict",
    path: SECURITY_PATH,
    expires: new Date(expiresAt),
  });
}

/** Remembers that this browser has been offered the app. */
export function setOfferedCookie(response: NextResponse, offer: string) {
  response.cookies.set(OFFERED_COOKIE, offer, {
    ...base,
    path: LOGIN_PATH,
    maxAge: SESSION_MAX_AGE,
  });
}

const LOGIN_PATH = "/api/auth/callback";
const LOGIN_MAX_AGE = 60 * 60;

export interface PendingLogin {
  state: string;
  codeVerifier: string;
  returnTo: string;
}

export function setLoginCookie(response: NextResponse, login: PendingLogin) {
  // Lax, because the person comes back from WorkOS's site.
  response.cookies.set(LOGIN_COOKIE, JSON.stringify(login), {
    ...base,
    path: LOGIN_PATH,
    maxAge: LOGIN_MAX_AGE,
  });
}

export function readLoginCookie(value: string | undefined) {
  try {
    return JSON.parse(value ?? "null") as PendingLogin | null;
  } catch {
    return null;
  }
}

export function clearLoginCookie(response: NextResponse) {
  response.cookies.delete({ name: LOGIN_COOKIE, path: LOGIN_PATH });
}

const DEVICE_PATH = "/api/auth/device";

export function setDeviceCookie(
  response: NextResponse,
  deviceCode: string,
  maxAge: number,
) {
  response.cookies.set(DEVICE_COOKIE, deviceCode, {
    ...base,
    sameSite: "strict",
    path: DEVICE_PATH,
    maxAge,
  });
}

export function clearDeviceCookie(response: NextResponse) {
  response.cookies.delete({ name: DEVICE_COOKIE, path: DEVICE_PATH });
}
