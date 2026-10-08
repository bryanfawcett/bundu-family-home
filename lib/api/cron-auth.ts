import type { NextRequest } from "next/server";

/**
 * Cron and manual price-fetch routes fail closed: CRON_SECRET must be set
 * and sent as `Authorization: Bearer <CRON_SECRET>` (Vercel Cron does this).
 */
export function isCronAuthorized(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  return request.headers.get("authorization") === `Bearer ${cronSecret}`;
}
