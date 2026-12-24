import { createRemoteJWKSet, decodeJwt, errors, jwtVerify } from "jose";

/**
 * Sign-in through WorkOS. Phones, tablets and computers go to its sign-in page
 * and come back (authorization code with PKCE); TVs show a code to approve on a
 * phone (the device flow, RFC 8628). Neither needs a secret.
 *
 * The WorkOS environment is shared with other apps and other organizations, so
 * a valid account is not enough: every token must also have been issued to this
 * app and for a family listed in FAMILY_ORGANIZATION_IDS. The family always
 * comes from the verified token, never from anything the browser sends.
 */

const USER_MANAGEMENT = "https://api.workos.com/user_management";
const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
const TIMEOUT_MS = 10_000;
const GUARDIAN = "guardian";

export interface AuthConfig {
  clientId: string;
  familyIds: string[];
}

export interface FamilySession {
  userId: string;
  organizationId: string;
  /** Holds the Guardian role in WorkOS, so may start the family's circle. */
  isGuardian: boolean;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface EstablishedSession {
  session: FamilySession;
  tokens: Tokens;
}

export interface DeviceAuthorization {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
}

export type PollResult =
  | { status: "pending" | "slow_down" | "denied" | "expired" }
  | { status: "authorized"; tokens: Tokens };

/** WorkOS could not be reached or failed: retry, don't sign anyone out. */
export class AuthUnavailableError extends Error {
  override name = "AuthUnavailableError";
}

/** Null until both variables are set, and then nobody can sign in. */
export function getAuthConfig(): AuthConfig | null {
  const clientId = process.env.WORKOS_CLIENT_ID?.trim();
  const familyIds = (process.env.FAMILY_ORGANIZATION_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!clientId || familyIds.length === 0) return null;
  return { clientId, familyIds };
}

async function request(
  path: string,
  form?: Record<string, string>,
): Promise<{ ok: boolean; body: Record<string, unknown> }> {
  let response: Response;
  try {
    response = await fetch(`${USER_MANAGEMENT}/${path}`, {
      method: form ? "POST" : "GET",
      body: form ? new URLSearchParams(form) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new AuthUnavailableError("WorkOS is unreachable", { cause: error });
  }
  if (response.status === 429 || response.status >= 500) {
    throw new AuthUnavailableError(`WorkOS returned ${response.status}`);
  }
  try {
    return { ok: response.ok, body: await response.json() };
  } catch (error) {
    throw new AuthUnavailableError("WorkOS sent an unreadable response", {
      cause: error,
    });
  }
}

function readTokens(body: Record<string, unknown>): Tokens {
  const { access_token: accessToken, refresh_token: refreshToken } = body;
  if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
    throw new AuthUnavailableError("WorkOS sent no tokens");
  }
  return { accessToken, refreshToken };
}

type KeySource = {
  issuer: string;
  keys: ReturnType<typeof createRemoteJWKSet>;
};
const keySources = new Map<string, Promise<KeySource>>();

/** The issuer names the environment's default app, so it has to be looked up. */
function getKeySource(clientId: string): Promise<KeySource> {
  let source = keySources.get(clientId);
  if (!source) {
    source = request(`${clientId}/.well-known/openid-configuration`).then(
      ({ ok, body }) => {
        if (
          !ok ||
          typeof body.issuer !== "string" ||
          typeof body.jwks_uri !== "string"
        ) {
          throw new AuthUnavailableError("WorkOS sent no signing keys");
        }
        return {
          issuer: body.issuer,
          keys: createRemoteJWKSet(new URL(body.jwks_uri)),
        };
      },
    );
    source.catch(() => keySources.delete(clientId));
    keySources.set(clientId, source);
  }
  return source;
}

/** Errors that mean the token itself is bad, not that keys failed to load. */
const TOKEN_ERRORS = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWKSNoMatchingKey,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
];

/** The family a token belongs to, or null when it doesn't let anyone in. */
export async function verifyAccessToken(
  config: AuthConfig,
  accessToken: string,
): Promise<FamilySession | null> {
  const { issuer, keys } = await getKeySource(config.clientId);
  try {
    const { payload } = await jwtVerify(accessToken, keys, {
      issuer,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    });
    const organizationId = payload.org_id;
    if (
      payload.client_id !== config.clientId ||
      typeof payload.sub !== "string" ||
      typeof organizationId !== "string" ||
      !config.familyIds.includes(organizationId)
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      organizationId,
      // WorkOS sends `roles` as well when someone holds more than one.
      isGuardian: [payload.role, payload.roles].flat().includes(GUARDIAN),
    };
  } catch (error) {
    if (TOKEN_ERRORS.some((TokenError) => error instanceof TokenError)) {
      return null;
    }
    throw new AuthUnavailableError("Could not check the sign-in", {
      cause: error,
    });
  }
}

async function refresh(
  config: AuthConfig,
  refreshToken: string,
  organizationId?: string,
): Promise<Tokens | null> {
  const { ok, body } = await request("authenticate", {
    grant_type: "refresh_token",
    client_id: config.clientId,
    refresh_token: refreshToken,
    ...(organizationId && { organization_id: organizationId }),
  });
  return ok ? readTokens(body) : null;
}

/**
 * Turns fresh tokens into a family session. Someone in several organizations
 * may have signed in to one that isn't a family, so WorkOS is asked to switch
 * to each approved family; it refuses unless they are a member.
 */
export async function establishFamily(
  config: AuthConfig,
  tokens: Tokens,
): Promise<EstablishedSession | null> {
  const session = await verifyAccessToken(config, tokens.accessToken);
  if (session) return { session, tokens };

  let { refreshToken } = tokens;
  for (const familyId of config.familyIds) {
    const switched = await refresh(config, refreshToken, familyId);
    if (!switched) continue;
    refreshToken = switched.refreshToken;
    const family = await verifyAccessToken(config, switched.accessToken);
    if (family) return { session: family, tokens: switched };
  }
  return null;
}

const refreshing = new Map<string, Promise<EstablishedSession | null>>();

/**
 * Renews an expired session. The display makes several requests at once and
 * WorkOS replaces the refresh token on use, so they share one renewal.
 */
export function renewSession(
  config: AuthConfig,
  refreshToken: string,
): Promise<EstablishedSession | null> {
  let renewal = refreshing.get(refreshToken);
  if (!renewal) {
    renewal = refresh(config, refreshToken)
      .then((tokens) => tokens && establishFamily(config, tokens))
      .finally(() => refreshing.delete(refreshToken));
    refreshing.set(refreshToken, renewal);
  }
  return renewal;
}

/** WorkOS's sign-in page, which sends the person back to `redirectUri`. */
export function signInUrl(
  config: AuthConfig,
  options: {
    redirectUri: string;
    state: string;
    codeChallenge: string;
    /** Asks who it is, even when that browser is still signed in to WorkOS. */
    askAgain?: boolean;
  },
): string {
  return `${USER_MANAGEMENT}/authorize?${new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    provider: "authkit",
    redirect_uri: options.redirectUri,
    state: options.state,
    code_challenge: options.codeChallenge,
    code_challenge_method: "S256",
    ...(options.askAgain && { max_age: "0" }),
  })}`;
}

/** Null when the code is spent, too old or not for this browser. */
export async function redeemSignInCode(
  config: AuthConfig,
  code: string,
  codeVerifier: string,
): Promise<Tokens | null> {
  const { ok, body } = await request("authenticate", {
    grant_type: "authorization_code",
    client_id: config.clientId,
    code,
    code_verifier: codeVerifier,
  });
  return ok ? readTokens(body) : null;
}

/**
 * Where a browser goes to be signed out of WorkOS too, so the next person on a
 * shared tablet is asked who they are. Null when the token names no session.
 */
export function signOutUrl(
  accessToken: string,
  returnTo: string,
): string | null {
  let sessionId: unknown;
  try {
    sessionId = decodeJwt(accessToken).sid;
  } catch {
    return null;
  }
  if (typeof sessionId !== "string") return null;
  return `${USER_MANAGEMENT}/sessions/logout?${new URLSearchParams({
    session_id: sessionId,
    return_to: returnTo,
  })}`;
}

export async function startDeviceSignIn(
  config: AuthConfig,
): Promise<DeviceAuthorization> {
  const { ok, body } = await request("authorize/device", {
    client_id: config.clientId,
  });
  if (
    !ok ||
    typeof body.device_code !== "string" ||
    typeof body.user_code !== "string" ||
    typeof body.verification_uri !== "string"
  ) {
    throw new AuthUnavailableError("WorkOS sent no sign-in code");
  }
  return {
    deviceCode: body.device_code,
    userCode: body.user_code,
    verificationUri: body.verification_uri,
    verificationUriComplete:
      typeof body.verification_uri_complete === "string"
        ? body.verification_uri_complete
        : body.verification_uri,
    expiresIn: Number(body.expires_in) || 300,
    interval: Number(body.interval) || 5,
  };
}

export async function pollDeviceSignIn(
  config: AuthConfig,
  deviceCode: string,
): Promise<PollResult> {
  const { ok, body } = await request("authenticate", {
    grant_type: DEVICE_GRANT,
    client_id: config.clientId,
    device_code: deviceCode,
  });
  if (ok) return { status: "authorized", tokens: readTokens(body) };
  switch (body.error) {
    case "authorization_pending":
      return { status: "pending" };
    case "slow_down":
      return { status: "slow_down" };
    case "access_denied":
      return { status: "denied" };
    case "expired_token":
    case "invalid_grant":
      return { status: "expired" };
    default:
      throw new AuthUnavailableError(
        `WorkOS refused the sign-in: ${String(body.error ?? body.code)}`,
      );
  }
}
