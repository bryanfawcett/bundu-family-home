import type { NextRequest } from "next/server";
import { reply } from "@/lib/api/reply";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import {
  getAuthConfig,
  verifyAccessToken,
  type FamilySession,
} from "@/lib/auth/workos";

/** Who is asking, proven by their sign-in and never by the request itself. */
export interface SignedIn {
  session: FamilySession;
  accessToken: string;
}

/**
 * Runs a route for someone who is signed in, and answers 401 to anyone else.
 * proxy.ts has already renewed an expired sign-in, and checked it, but whose
 * it is must come from the token too.
 */
export function withSignIn<Context = void>(
  handler: (
    request: NextRequest,
    signedIn: SignedIn,
    context: Context,
  ) => Promise<Response>,
) {
  return withApiHandler<Context>(async (request, context) => {
    const config = getAuthConfig();
    const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
    const session =
      config && accessToken
        ? await verifyAccessToken(config, accessToken)
        : null;
    if (!accessToken || !session) {
      return reply({ error: "Sign in to continue" }, 401);
    }
    return handler(request, { session, accessToken }, context);
  });
}
