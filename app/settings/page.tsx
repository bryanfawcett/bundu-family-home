import type { Metadata } from "next";
import { SettingsPage } from "@/components/settings/settings-page";

export const metadata: Metadata = {
  title: "Settings | Bundu Family",
  description: "Change how your family home looks here, and how you sign in.",
};

export default function Page() {
  return <SettingsPage />;
}
