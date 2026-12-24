import { env } from "cloudflare:workers";
import type { NextRequest } from "next/server";
import { reply } from "@/lib/api/reply";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { logger } from "@/lib/utils/logger";

/**
 * Runs a sign-in route that anyone can reach and that asks WorkOS something.
 * One internet address gets SIGN_IN_LIMIT (cloudflare.config.ts) a minute.
 */
export function withSignInLimit(
  handler: (request: NextRequest) => Promise<Response>,
) {
  return withApiHandler(async (request) => {
    if (await mayTrySignIn(request)) return handler(request);
    const refused = reply({ error: "Too many tries. Wait a minute." }, 429);
    refused.headers.set("Retry-After", "60");
    return refused;
  });
}

/** Counts one more sign-in request, and says whether it may go on. */
export async function mayTrySignIn(request: NextRequest): Promise<boolean> {
  const address = request.headers.get("cf-connecting-ip") ?? "";
  const key = `${request.nextUrl.pathname} ${address}`;
  try {
    return (await env.SIGN_IN_LIMIT.limit({ key })).success;
  } catch (error) {
    // A broken counter must not lock the family out.
    logger.error("Could not count sign-ins", error);
    return true;
  }
}
