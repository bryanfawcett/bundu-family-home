import type { Metadata } from "next";
import { InstallPage } from "@/components/install/install-page";
import { safeReturnPath } from "@/lib/auth/paths";

export const metadata: Metadata = {
  title: "Install the app | Bundu Family Home",
  description: "Get the family app on a phone, tablet or TV.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  return <InstallPage next={from ? safeReturnPath(from) : undefined} />;
}
