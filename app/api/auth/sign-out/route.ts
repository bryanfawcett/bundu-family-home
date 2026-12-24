import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, clearSessionCookies } from "@/lib/auth/cookies";
import { signInPath } from "@/lib/auth/paths";
import { signOutUrl } from "@/lib/auth/workos";

/**
 * POST /api/auth/sign-out: this device forgets the family. A browser then goes
 * to `next`, which signs it out of WorkOS too; a TV has nothing to do there.
 */
export function POST(request: NextRequest) {
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const signIn = `${request.nextUrl.origin}${signInPath({})}`;
  const response = NextResponse.json(
    {
      status: "signed_out",
      next: (accessToken && signOutUrl(accessToken, signIn)) || signIn,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearSessionCookies(response);
  return response;
}
