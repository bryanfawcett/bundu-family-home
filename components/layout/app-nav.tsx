"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Download,
  House,
  MessageCircle,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Video,
} from "@/components/ui/icons";
import { MziziBottomNav } from "@/components/ui/mzizi-bottom-nav";
import { MziziHeader } from "@/components/ui/mzizi-header";
import { MziziSidebar } from "@/components/ui/mzizi-sidebar";
import { SignOutRow } from "@/components/settings/account-parts";
import { PROFILE_PATH, SETTINGS_PATH } from "@/components/settings/sections";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { CALL_PATH } from "@/lib/calls/protocol";
import { cn } from "@/lib/utils";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { useTvApp } from "@/lib/hooks/use-tv-app";

const APP_NAME = "Bundu Family";
/** The wild dog says "Bundu". */
const SHORT_NAME = "Family";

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
  href: PROFILE_PATH,
  icon: User,
};

const SEARCH = {
  id: "search",
  label: "Search",
  href: "/search",
  icon: Search,
};
const SETTINGS = {
  id: "settings",
  label: "Settings",
  href: SETTINGS_PATH,
  icon: Settings,
};

/** The phone app has the same sections in the same order. */
const SECTIONS = [HOME, FAMILY, CALL, THEMES, PROFILE];

const SIDEBAR = [
  {
    label: "Family",
    items: [HOME, { ...FAMILY, label: "Chat and board" }, CALL],
  },
  {
    label: "This screen",
    items: [
      THEMES,
      SETTINGS,
      { label: "Stock prices", href: "/stocks", icon: TrendingUp },
    ],
  },
  {
    label: "You and help",
    items: [
      SEARCH,
      PROFILE,
      {
        label: "Install on another device",
        href: "/install",
        icon: Download,
      },
      { label: "Help", href: "/help", icon: BookOpen },
      { label: "Privacy", href: "/privacy", icon: ShieldCheck },
    ],
  },
];

/** The wild dog, Bundu Family's mark, from mzizi-registry#868. TODO(mzizi): brand="bundu-family" on the header and sidebar */
const Logo = ({ dark }: { dark?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a small static mark, already sized
  <img
    src={`/icons/bundu-family-${dark ? "dark" : "light"}.png`}
    alt=""
    width={33}
    height={33}
    className="size-[33px] shrink-0"
  />
);

/** `current` is for a page whose address belongs to another section. */
function useSection(current?: string) {
  const pathname = usePathname() ?? "";
  return [...SECTIONS, SEARCH, SETTINGS].find(({ id, href }) =>
    current
      ? id === current
      : pathname === href || pathname.startsWith(`${href}/`),
  );
}

/** The phone and tablet app has its own bars, and a TV's remote would have to pass them. */
function useInApp() {
  const phoneApp = usePhoneApp();
  return useTvApp() || phoneApp;
}

/** The floating bar of every signed-in page on a phone. Never in an app. */
export function AppNav({
  className,
  dark,
  inFlow,
  current,
}: {
  className?: string;
  dark?: boolean;
  inFlow?: boolean;
  current?: string;
}) {
  const section = useSection(current);
  if (useInApp()) return null;
  return (
    <div
      data-mode={dark ? "dark" : undefined}
      className={cn("mzizi-page contents", className)}
    >
      {/* TODO(mzizi): with 9 px between them, five names don't fit on a small phone. */}
      <MziziBottomNav
        label="Main"
        items={SECTIONS}
        activeId={section?.id ?? "none"}
        inFlow={inFlow}
        className="max-[389px]:gap-0.5 max-[389px]:px-1.5"
      />
    </div>
  );
}

/**
 * The top of every page. Never in an app.
 */
export function AppHeader({
  signedOut,
  current,
  ...look
}: {
  /** For the pages that anyone can open: only the name, as the way home. */
  signedOut?: boolean;
  current?: string;
  clear?: boolean;
  dark?: boolean;
  className?: string;
}) {
  const section = useSection(current);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (useInApp()) return null;
  return (
    <>
      <MziziHeader
        appName={APP_NAME}
        shortName={SHORT_NAME}
        logo={<Logo dark={look.dark} />}
        homeHref={DISPLAY_PATH}
        navItems={signedOut ? [] : [HOME, FAMILY, THEMES]}
        icons={
          signedOut
            ? undefined
            : {
                search: SEARCH,
                action: { ...CALL, label: "Family call" },
                profile: PROFILE,
              }
        }
        activeHref={section?.href}
        sidebar={signedOut ? undefined : { open, onOpen: () => setOpen(true) }}
        {...look}
      />
      {open && (
        <MziziSidebar
          sections={SIDEBAR}
          header={
            <span className="flex min-w-0 items-center gap-3 font-serif text-xl font-bold leading-tight">
              <Logo dark={look.dark} />
              {SHORT_NAME}
            </span>
          }
          footer={<SignOutRow />}
          activeHref={section?.href ?? pathname ?? undefined}
          dark={look.dark}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
