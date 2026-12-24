import type { Metadata } from "next";
import { SignInScreen } from "@/components/auth/sign-in-screen";
import { safeReturnPath } from "@/lib/auth/paths";

export const metadata: Metadata = { title: "Sign in | Bundu Family" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  return <SignInScreen returnTo={safeReturnPath(from)} />;
}
