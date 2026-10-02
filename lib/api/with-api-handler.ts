import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/utils/logger";

export function withApiHandler(
  handler: (request: NextRequest) => Promise<Response>,
) {
  return async (request: NextRequest) => {
    try {
      return await handler(request);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Internal server error";
      logger.error("API error", error, {
        url: request.url,
        method: request.method,
      });
      const safeMessage =
        process.env.NODE_ENV === "production"
          ? "Internal server error"
          : message;
      return NextResponse.json({ error: safeMessage }, { status: 500 });
    }
  };
}
