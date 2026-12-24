import type { Metadata } from "next";
import { WelcomePage } from "@/components/profile/welcome-page";
import { safeReturnPath } from "@/lib/auth/paths";

export const metadata: Metadata = {
  title: "Welcome | Bundu Family",
  description: "Say what your name is.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  return <WelcomePage next={safeReturnPath(from)} />;
}
