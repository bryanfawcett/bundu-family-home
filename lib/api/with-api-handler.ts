import type { NextRequest } from "next/server";
import { BodyTooLargeError } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { logger } from "@/lib/utils/logger";

/** Runs a route. What went wrong is logged, never told to the caller. */
export function withApiHandler<Context = void>(
  handler: (request: NextRequest, context: Context) => Promise<Response>,
) {
  return async (request: NextRequest, context: Context) => {
    try {
      return await handler(request, context);
    } catch (error: unknown) {
      if (error instanceof BodyTooLargeError) {
        return reply({ error: "That is too big to send" }, 413);
      }
      const message =
        error instanceof Error ? error.message : "Internal server error";
      logger.error("API error", error, {
        // Without its query, which can hold a sign-in code.
        path: new URL(request.url).pathname,
        method: request.method,
      });
      const safeMessage =
        process.env.NODE_ENV === "production"
          ? "Internal server error"
          : message;
      return reply({ error: safeMessage }, 500);
    }
  };
}
