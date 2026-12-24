"use client";

import {
  User,
  House,
  MessageCircle,
  Palette,
  Video,
} from "@/components/ui/icons";
import {
  MziziBottomNav,
  type BottomNavItem,
} from "@/components/ui/mzizi-bottom-nav";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { CALL_PATH } from "@/lib/calls/protocol";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { useTvApp } from "@/lib/hooks/use-tv-app";

/** The phone app has the same sections in the same order. */
const SECTIONS: BottomNavItem[] = [
  { id: "home", label: "Home", href: DISPLAY_PATH, icon: House },
  { id: "family", label: "Family", href: MESSAGES_PATH, icon: MessageCircle },
  { id: "call", label: "Call", href: CALL_PATH, icon: Video },
  { id: "themes", label: "Themes", href: "/themes", icon: Palette },
  { id: "profile", label: "Profile", href: "/profile", icon: User },
];

/** The bar at the bottom of every signed-in page on a phone. Never in an app. */
export function AppNav(props: {
  className?: string;
  dark?: boolean;
  current?: string;
}) {
  const tvApp = useTvApp();
  if (usePhoneApp() || tvApp) return null;
  return <MziziBottomNav items={SECTIONS} {...props} />;
}
