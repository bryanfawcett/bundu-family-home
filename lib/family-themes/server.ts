import { env } from "cloudflare:workers";
import { cookies } from "next/headers";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";

/**
 * The signed-in family's own themes, or null for anyone else. proxy.ts has
 * checked the sign-in, but which family it is must come from the token too.
 */
export async function openThemeBox() {
  const config = getAuthConfig();
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  const session =
    config && accessToken ? await verifyAccessToken(config, accessToken) : null;
  return session && env.THEME_BOX.getByName(session.organizationId);
}

const NO_STORE = { "Cache-Control": "no-store" };

export const answer = (body: object, status = 200) =>
  Response.json(body, { status, headers: NO_STORE });

export const signInFirst = () => answer({ error: "Sign in to continue" }, 401);
