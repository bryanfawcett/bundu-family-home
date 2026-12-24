import type { ReactNode } from "react";
import { HomeLink } from "@/components/layout/home-link";

/** Opened from a home screen icon, a guide has no browser button to go back. */
export default function HelpLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <nav
        aria-label="Main"
        className="mx-auto max-w-2xl px-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
      >
        <HomeLink />
      </nav>
      {children}
    </>
  );
}
