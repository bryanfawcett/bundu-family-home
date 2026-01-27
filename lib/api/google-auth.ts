import connectDB from '@/lib/db/mongodb';
import GoogleToken from '@/lib/db/models/GoogleToken';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/tasks.readonly',
  'https://www.googleapis.com/auth/photoslibrary.readonly',
];

function getClientId(): string {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new Error('GOOGLE_CLIENT_ID is not configured');
  return id;
}

function getClientSecret(): string {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error('GOOGLE_CLIENT_SECRET is not configured');
  return secret;
}

function getRedirectUri(): string {
  return process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3123/api/auth/google/callback';
}

export function getAuthUrl(): string {
  const params = new URLSearchParams({
    client_id: getClientId(),
    redirect_uri: getRedirectUri(),
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCode(code: string): Promise<void> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: getClientId(),
      client_secret: getClientSecret(),
      redirect_uri: getRedirectUri(),
      grant_type: 'authorization_code',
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
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${data.access_token}` },
    });
    if (profileRes.ok) {
      const profile = await profileRes.json();
      userName = profile.name;
      userEmail = profile.email;
      userPhoto = profile.picture;
    }
  } catch {
    // Profile fetch is best-effort
  }

  await connectDB();
  await GoogleToken.findOneAndUpdate(
    {},
    {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
      scopes: SCOPES,
      ...(userName && { userName }),
      ...(userEmail && { userEmail }),
      ...(userPhoto && { userPhoto }),
    },
    { upsert: true, new: true }
  );
}

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: getClientId(),
      client_secret: getClientSecret(),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token refresh failed: ${error}`);
  }

  const data = await response.json();

  await GoogleToken.findOneAndUpdate(
    {},
    {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    }
  );

  return data.access_token;
}

export async function getValidToken(): Promise<string> {
  await connectDB();
  const token = await GoogleToken.findOne();

  if (!token) {
    throw new Error('Not authenticated with Google');
  }

  // Refresh if expiring within 5 minutes
  const bufferMs = 5 * 60 * 1000;
  if (token.expiresAt.getTime() - Date.now() < bufferMs) {
    return refreshAccessToken(token.refreshToken);
  }

  return token.accessToken;
}

export async function isAuthenticated(): Promise<{
  authenticated: boolean;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
  authenticatedAt?: string;
}> {
  try {
    await connectDB();
    const token = await GoogleToken.findOne();
    if (!token) return { authenticated: false, scopes: [] };

    // Backfill profile data if missing (token created before profile fetch was added)
    if (!token.userName && token.accessToken) {
      try {
        const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          if (profile.name || profile.email) {
            token.userName = profile.name;
            token.userEmail = profile.email;
            token.userPhoto = profile.picture;
            await token.save();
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
      authenticatedAt: (token as any).updatedAt?.toISOString(),
    };
  } catch {
    return { authenticated: false, scopes: [] };
  }
}

export async function revokeToken(): Promise<void> {
  await connectDB();
  const token = await GoogleToken.findOne();

  if (token) {
    try {
      await fetch(`${GOOGLE_REVOKE_URL}?token=${token.accessToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
    } catch {
      // Revocation is best-effort
    }
    await GoogleToken.deleteMany({});
  }
}
