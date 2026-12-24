"use client";

import { usePathname } from "next/navigation";
import {
  House,
  MessageCircle,
  Palette,
  User,
  Video,
} from "@/components/ui/icons";
import { MziziBottomNav } from "@/components/ui/mzizi-bottom-nav";
import { MziziHeader } from "@/components/ui/mzizi-header";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { CALL_PATH } from "@/lib/calls/protocol";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { useTvApp } from "@/lib/hooks/use-tv-app";

const HOME = { id: "home", label: "Home", href: DISPLAY_PATH, icon: House };
const FAMILY = {
  id: "family",
  label: "Family",
  href: MESSAGES_PATH,
  icon: MessageCircle,
};
const CALL = { id: "call", label: "Call", href: CALL_PATH, icon: Video };
const THEMES = {
  id: "themes",
  label: "Themes",
  href: "/themes",
  icon: Palette,
};
const PROFILE = {
  id: "profile",
  label: "Profile",
  href: "/profile",
  icon: User,
};

/** The phone app has the same sections in the same order. */
const SECTIONS = [HOME, FAMILY, CALL, THEMES, PROFILE];

/** `current` is for a page whose address belongs to another section. */
function useSection(current?: string) {
  const pathname = usePathname() ?? "";
  return SECTIONS.find(({ id, href }) =>
    current
      ? id === current
      : pathname === href || pathname.startsWith(`${href}/`),
  );
}

/** The floating bar of every signed-in page on a phone. Never on a TV. */
export function AppNav({
  current,
  ...look
}: {
  className?: string;
  dark?: boolean;
  inFlow?: boolean;
  current?: string;
}) {
  const section = useSection(current);
  if (useTvApp()) return null;
  return <MziziBottomNav items={SECTIONS} activeId={section?.id} {...look} />;
}

/**
 * The top of every page. Not on a TV, where a remote would have to pass it
 * each time.
 */
export function AppHeader({
  signedOut,
  current,
  ...look
}: {
  /** For the pages that anyone can open: only the name, as the way home. */
  signedOut?: boolean;
  current?: string;
  sidebar?: { open: boolean; onToggle: () => void };
  clear?: boolean;
  dark?: boolean;
  className?: string;
}) {
  const section = useSection(current);
  if (useTvApp()) return null;
  return (
    <MziziHeader
      appName="Bundu Family"
      logo={
        // eslint-disable-next-line @next/next/no-img-element -- a small static icon, already sized
        <img
          src="/icons/icon-180.png"
          alt=""
          width={28}
          height={28}
          className="size-7 shrink-0 rounded-[7px]"
        />
      }
      homeHref={DISPLAY_PATH}
      navItems={signedOut ? [] : [HOME, FAMILY, THEMES]}
      icons={
        signedOut
          ? undefined
          : { action: { ...CALL, label: "Family call" }, profile: PROFILE }
      }
      activeHref={section?.href}
      {...look}
    />
  );
}
