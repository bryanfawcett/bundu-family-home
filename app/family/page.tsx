import type { Metadata, Viewport } from "next";
import { FamilyMessages } from "@/components/family/family-messages";

export const metadata: Metadata = {
  title: "Chat and board | Bundu Family",
  description: "Your family's chat and message board.",
  appleWebApp: { capable: true, title: "Family" },
  icons: { apple: "/icons/icon-180.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The box to write in stays above the keyboard.
  interactiveWidget: "resizes-content",
};

export default function FamilyPage() {
  return <FamilyMessages />;
}
