import app from "vinext/server/fetch-handler";
import { env as bindings } from "cloudflare:workers";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import {
  getAuthConfig,
  verifyAccessToken,
  type FamilySession,
} from "@/lib/auth/workos";
import { CALL_SOCKET_PATH } from "@/lib/calls/protocol";
import { LIVE_PATH } from "@/lib/family/messages";
import { logger } from "@/lib/utils/logger";
import { FAMILY_HEADER, USER_HEADER } from "./family-room";

export { CallRoom } from "./call-room";
export { FamilyRoom } from "./family-room";
export { SealRoom } from "./seal-room";

/** Each live connection's address, and the family room that answers it. */
const LIVE_ROOMS = {
  [LIVE_PATH]: "FAMILY_ROOM",
  [CALL_SOCKET_PATH]: "CALL_ROOM",
} as const;
export { ThemeBox } from "./theme-box";

function readCookie(request: Request, name: string): string | undefined {
  return request.headers
    .get("Cookie")
    ?.split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

/** The same request, saying whose it is whatever the browser claimed. */
function asUser(
  request: Request,
  { userId, organizationId }: FamilySession,
): Request {
  const headers = new Headers(request.headers);
  headers.set(USER_HEADER, userId);
  headers.set(FAMILY_HEADER, organizationId);
  return new Request(request, { headers });
}

/**
 * Opens a live connection to the signed-in family's room. It answers here
 * because a page or an API route can't return a WebSocket, so it checks the
 * sign-in itself. An expired one is refused: loading anything else renews it.
 */
async function openLive(
  request: Request,
  room: "FAMILY_ROOM" | "CALL_ROOM",
): Promise<Response> {
  if (request.headers.get("Upgrade") !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }
  // Browsers let any site open a WebSocket here, cookies included.
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const config = getAuthConfig();
  const accessToken = readCookie(request, ACCESS_COOKIE);
  try {
    const session =
      config && accessToken
        ? await verifyAccessToken(config, accessToken)
        : null;
    if (!session) return new Response(null, { status: 401 });
    return await bindings[room]
      .getByName(session.organizationId)
      .fetch(asUser(request, session));
  } catch (error) {
    logger.error("Could not open a live connection", error);
    return new Response(null, { status: 503 });
  }
}

const worker = {
  fetch(request: Request, env: unknown, ctx: unknown) {
    const { pathname } = new URL(request.url);
    return pathname === LIVE_PATH || pathname === CALL_SOCKET_PATH
      ? openLive(request, LIVE_ROOMS[pathname])
      : app.fetch(request, env, ctx);
  },
};

export default worker;
