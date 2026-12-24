import app from "vinext/server/fetch-handler";
import { env as bindings } from "cloudflare:workers";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import { CALL_SOCKET_PATH } from "@/lib/calls/protocol";
import { logger } from "@/lib/utils/logger";

export { CallRoom } from "./call-room";
export { ThemeBox } from "./theme-box";

function readCookie(request: Request, name: string): string | undefined {
  return request.headers
    .get("Cookie")
    ?.split("; ")
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

/**
 * Opens a live connection to the signed-in family's room. It answers here
 * because a page or an API route can't return a WebSocket, so it checks the
 * sign-in itself. An expired one is refused: loading anything else renews it.
 */
async function openLive(request: Request): Promise<Response> {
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
    return await bindings.CALL_ROOM.getByName(session.organizationId).fetch(
      request,
    );
  } catch (error) {
    logger.error("Could not open a live connection", error);
    return new Response(null, { status: 503 });
  }
}

const worker = {
  fetch(request: Request, env: unknown, ctx: unknown) {
    return new URL(request.url).pathname === CALL_SOCKET_PATH
      ? openLive(request)
      : app.fetch(request, env, ctx);
  },
};

export default worker;
