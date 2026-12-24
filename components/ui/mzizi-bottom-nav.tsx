"use client";

import type { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Mzizi's phone navigation, floating above the page as in Mukoko Weather.
 * It follows variant="floating" of Mzizi's mzizi-bottom-nav (4.59.0), with the
 * same names and sizes. TODO(mzizi): swap it for theirs once that can stand
 * below a page, as `inFlow` does here for the chat.
 */
export interface BottomNavItem {
  id: string;
  label: string;
  href: string;
  icon: Icon;
}

/** Keeps the foot of a page clear of the bar. */
export const BOTTOM_NAV_CLEARANCE =
  "max-md:pb-[calc(105px+env(safe-area-inset-bottom))]";

interface MziziBottomNavProps {
  /** Five at most. */
  items: BottomNavItem[];
  activeId?: string;
  className?: string;
  dark?: boolean;
  /** Stands below the page instead of over it. */
  inFlow?: boolean;
}

export function MziziBottomNav({
  items,
  activeId,
  className,
  dark,
  inFlow,
}: MziziBottomNavProps) {
  return (
    <div
      data-mode={dark ? "dark" : undefined}
      className={cn(
        "mzizi-page pointer-events-none shrink-0 px-[17px] pb-[calc(21px+env(safe-area-inset-bottom))] md:hidden",
        inFlow
          ? "pt-[7px]"
          : "fixed inset-x-0 bottom-0 z-50 bg-linear-to-t from-background from-30% pt-7",
        className,
      )}
    >
      <nav
        aria-label="Main"
        data-slot="mzizi-bottom-nav"
        className="pointer-events-auto mx-auto flex h-[70px] max-w-md items-stretch gap-0.5 rounded-full border border-border bg-card p-1.5 shadow-lg"
      >
        {items.map(({ id, label, href, icon: Icon }) => {
          const active = id === activeId;
          return (
            <a
              key={id}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring",
                active ? "bg-muted text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-[23px]" />
              {label}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
