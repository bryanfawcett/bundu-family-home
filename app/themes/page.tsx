import type { Metadata } from "next";
import { ThemeManager } from "@/components/themes/family/theme-manager";

export const metadata: Metadata = {
  title: "Your family's themes | Bundu Family Home",
  description: "Add a theme you made, and use it on any of your screens.",
};

export default function ThemesPage() {
  return <ThemeManager />;
}
