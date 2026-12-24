import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { SignedIn, SignIn } from "@/components/auth/sign-in";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { safeReturnPath } from "@/lib/auth/paths";
import { guessScreenKind } from "@/lib/auth/screen-kind";
import { isSignInProblem } from "@/lib/auth/sign-in-problems";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";

export const metadata: Metadata = { title: "Sign in | Bundu Family" };

async function currentFamily(): Promise<string | undefined> {
  const config = getAuthConfig();
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!config || !accessToken) return undefined;
  return (await verifyAccessToken(config, accessToken))?.organizationId;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { from, problem, signed_in: justSignedIn } = await searchParams;
  const returnTo = safeReturnPath(from);
  // Only straight after signing in: anything else could go round in circles.
  const familyId = justSignedIn ? await currentFamily() : undefined;
  if (familyId) return <SignedIn familyId={familyId} returnTo={returnTo} />;

  return (
    <SignIn
      returnTo={returnTo}
      screen={guessScreenKind((await headers()).get("user-agent"))}
      problem={isSignInProblem(problem) ? problem : undefined}
    />
  );
}
