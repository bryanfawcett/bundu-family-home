import {
  googleTokensDb,
  findOneBySelector,
  upsertBySelector,
  type CouchGoogleToken,
} from "@/lib/db/couchdb";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/tasks.readonly",
  "https://www.googleapis.com/auth/photoslibrary.readonly",
];

function getClientId(): string {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new Error("GOOGLE_CLIENT_ID is not configured");
  return id;
}

function getClientSecret(): string {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error("GOOGLE_CLIENT_SECRET is not configured");
  return secret;
}

function getRedirectUri(): string {
  return (
    process.env.GOOGLE_REDIRECT_URI ||
    "http://localhost:3123/api/auth/google/callback"
  );
}

/**
 * Get Google OAuth URL with optional user state for multi-tenant auth
 */
export function getAuthUrl(userId?: string): string {
  const params = new URLSearchParams({
    client_id: getClientId(),
    redirect_uri: getRedirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
  });

  // Include userId in state for callback to associate token with user
  if (userId) {
    params.set("state", userId);
  }

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange OAuth code for tokens and store for user
 * @param code OAuth authorization code
 * @param userId User ID to associate token with
 */
export async function exchangeCode(
  code: string,
  userId?: string,
): Promise<void> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: getClientId(),
      client_secret: getClientSecret(),
      redirect_uri: getRedirectUri(),
      grant_type: "authorization_code",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token exchange failed: ${error}`);
  }

  const data = await response.json();

  // Fetch user profile info
  let userName: string | undefined;
  let userEmail: string | undefined;
  let userPhoto: string | undefined;
  try {
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${data.access_token}` },
      },
    );
    if (profileRes.ok) {
      const profile = await profileRes.json();
      userName = profile.name;
      userEmail = profile.email;
      userPhoto = profile.picture;
    }
  } catch {
    // Profile fetch is best-effort
  }

  const db = await googleTokensDb();
  const selector = userId ? { userId } : {};

  await upsertBySelector<CouchGoogleToken>(db, selector, {
    ...(userId && { userId }),
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000).toISOString(),
    scopes: SCOPES,
    ...(userName && { userName }),
    ...(userEmail && { userEmail }),
    ...(userPhoto && { userPhoto }),
  } as Partial<CouchGoogleToken>);
}

async function refreshAccessToken(
  refreshToken: string,
  userId?: string,
): Promise<string> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: getClientId(),
      client_secret: getClientSecret(),
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token refresh failed: ${error}`);
  }

  const data = await response.json();

  const db = await googleTokensDb();
  const selector = userId ? { userId } : {};
  const existing = await findOneBySelector<CouchGoogleToken>(db, selector);

  if (existing) {
    existing.accessToken = data.access_token;
    existing.expiresAt = new Date(
      Date.now() + data.expires_in * 1000,
    ).toISOString();
    existing.updatedAt = new Date().toISOString();
    await db.insert(existing);
  }

  return data.access_token;
}

/**
 * Get a valid access token, refreshing if needed
 * @param userId Optional user ID for multi-tenant; if not provided, uses global token (legacy)
 */
export async function getValidToken(userId?: string): Promise<string> {
  const db = await googleTokensDb();
  const selector = userId ? { userId } : {};
  const token = await findOneBySelector<CouchGoogleToken>(db, selector);

  if (!token) {
    throw new Error("Not authenticated with Google");
  }

  // Refresh if expiring within 5 minutes
  const bufferMs = 5 * 60 * 1000;
  if (new Date(token.expiresAt).getTime() - Date.now() < bufferMs) {
    return refreshAccessToken(token.refreshToken, userId);
  }

  return token.accessToken;
}

/**
 * Check if Google is authenticated
 * @param userId Optional user ID for multi-tenant; if not provided, uses global token (legacy)
 */
export async function isAuthenticated(userId?: string): Promise<{
  authenticated: boolean;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
  authenticatedAt?: string;
}> {
  try {
    const db = await googleTokensDb();
    const selector = userId ? { userId } : {};
    const token = await findOneBySelector<CouchGoogleToken>(db, selector);
    if (!token) return { authenticated: false, scopes: [] };

    // Backfill profile data if missing
    if (!token.userName && token.accessToken) {
      try {
        const profileRes = await fetch(
          "https://www.googleapis.com/oauth2/v2/userinfo",
          {
            headers: { Authorization: `Bearer ${token.accessToken}` },
          },
        );
        if (profileRes.ok) {
          const profile = await profileRes.json();
          if (profile.name || profile.email) {
            token.userName = profile.name;
            token.userEmail = profile.email;
            token.userPhoto = profile.picture;
            token.updatedAt = new Date().toISOString();
            await db.insert(token);
          }
        }
      } catch {
        // Profile backfill is best-effort
      }
    }

    return {
      authenticated: true,
      scopes: token.scopes,
      userName: token.userName,
      userEmail: token.userEmail,
      userPhoto: token.userPhoto,
      authenticatedAt: token.updatedAt,
    };
  } catch {
    return { authenticated: false, scopes: [] };
  }
}

/**
 * Revoke Google token
 * @param userId Optional user ID for multi-tenant; if not provided, revokes global token (legacy)
 */
export async function revokeToken(userId?: string): Promise<void> {
  const db = await googleTokensDb();
  const selector = userId ? { userId } : {};
  const token = await findOneBySelector<CouchGoogleToken>(db, selector);

  if (token) {
    try {
      await fetch(`${GOOGLE_REVOKE_URL}?token=${token.accessToken}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
    } catch {
      // Revocation is best-effort
    }

    await db.destroy(token._id, token._rev);
  }
}
