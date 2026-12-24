"use client";

import { House } from "@/components/ui/icons";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { cn } from "@/lib/utils";

/** The way home from a page that has no bar at the bottom. */
export function HomeLink({ className }: { className?: string }) {
  if (useTvApp()) return null;
  return (
    <a
      href={DISPLAY_PATH}
      className={cn(
        "inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-base font-medium outline-none focus-visible:ring-4 focus-visible:ring-ring",
        className,
      )}
    >
      <House className="h-5 w-5" aria-hidden="true" />
      Home
    </a>
  );
}
