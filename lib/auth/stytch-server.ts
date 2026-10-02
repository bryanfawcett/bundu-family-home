import * as stytch from "stytch";

let client: stytch.Client | null = null;

export function getStytchClient(): stytch.Client {
  if (!client) {
    const projectId = process.env.STYTCH_PROJECT_ID;
    const secret = process.env.STYTCH_SECRET;

    if (!projectId || !secret) {
      throw new Error("Stytch credentials not configured");
    }

    client = new stytch.Client({
      project_id: projectId,
      secret: secret,
    });
  }

  return client;
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name?: string;
}

/**
 * Validate a Stytch session token and return user info
 */
export async function validateSession(
  sessionToken: string,
): Promise<AuthenticatedUser | null> {
  try {
    const stytchClient = getStytchClient();
    const response = await stytchClient.sessions.authenticate({
      session_token: sessionToken,
    });

    if (!response.session) {
      return null;
    }

    // Get user details from user_id in session
    const userId = response.session.user_id;
    const userResponse = await stytchClient.users.get({ user_id: userId });

    return {
      userId: userResponse.user_id,
      email: userResponse.emails[0]?.email || "",
      name: userResponse.name?.first_name
        ? `${userResponse.name.first_name} ${userResponse.name.last_name || ""}`.trim()
        : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Validate a session JWT (for middleware)
 */
export async function validateSessionJWT(
  jwt: string,
): Promise<AuthenticatedUser | null> {
  try {
    const stytchClient = getStytchClient();
    const response = await stytchClient.sessions.authenticateJwt({
      session_jwt: jwt,
    });

    if (!response.session) {
      return null;
    }

    // Get user details from user_id in session
    const userId = response.session.user_id;
    const userResponse = await stytchClient.users.get({ user_id: userId });

    return {
      userId: userResponse.user_id,
      email: userResponse.emails[0]?.email || "",
      name: userResponse.name?.first_name
        ? `${userResponse.name.first_name} ${userResponse.name.last_name || ""}`.trim()
        : undefined,
    };
  } catch {
    return null;
  }
}
