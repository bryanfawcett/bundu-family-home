"use client";

import type { LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Mzizi's standard phone navigation, from mzizi-registry at 4b0ccc9
 * (n7-shell/mzizi-bottom-nav.tsx). Changed for this app: the open page is
 * announced, the space under the home indicator is added to the bar instead of
 * taken from it, and the raised button in the middle is left out, because no
 * page here has one main thing to create.
 */
export interface BottomNavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

interface MziziBottomNavProps {
  /** Five at most. */
  items: BottomNavItem[];
  className?: string;
  dark?: boolean;
  /** The item to mark, where the address belongs to another one. */
  current?: string;
}

export function MziziBottomNav({
  items,
  className,
  dark,
  current,
}: MziziBottomNavProps) {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Main"
      data-slot="mzizi-bottom-nav"
      data-mode={dark ? "dark" : undefined}
      className={cn(
        "mzizi-page fixed inset-x-0 bottom-0 z-50 flex shrink-0 items-stretch justify-around border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden",
        className,
      )}
    >
      {items.map(({ id, label, href, icon: Icon }) => {
        const active = current
          ? id === current
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <a
            key={id}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-16 min-w-14 flex-1 flex-col items-center justify-center gap-[3px] text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            {active && (
              <span className="absolute top-0 h-[2.5px] w-7 rounded-full bg-primary" />
            )}
            <Icon
              aria-hidden="true"
              className="size-[21px]"
              strokeWidth={active ? 2.2 : 1.8}
            />
            {label}
          </a>
        );
      })}
    </nav>
  );
}
