import { env } from "cloudflare:workers";
import { NextResponse, type NextRequest } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import type { Member } from "./messages";

type Room = ReturnType<typeof env.FAMILY_ROOM.getByName>;

export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Runs a handler with the caller's own family room. The family and the person
 * come from the verified sign-in, never from the request.
 */
export function withFamilyRoom(
  handler: (
    request: NextRequest,
    room: Room,
    member: Member,
  ) => Promise<Response>,
) {
  return withApiHandler(async (request) => {
    const config = getAuthConfig();
    // proxy.ts has already renewed an expired sign-in.
    const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
    const session =
      config && accessToken
        ? await verifyAccessToken(config, accessToken)
        : null;
    if (!session) return reply({ error: "Sign in to continue" }, 401);
    return handler(request, env.FAMILY_ROOM.getByName(session.organizationId), {
      id: session.userId,
      isGuardian: session.isGuardian,
    });
  });
}

/** The request's JSON object, or an empty one when it isn't one. */
export async function readBody(
  request: NextRequest,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object"
    ? (body as Record<string, unknown>)
    : {};
}
