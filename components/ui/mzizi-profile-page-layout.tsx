import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Mzizi's standard profile page, from mzizi-registry at 4b0ccc9
 * (n6-pages/mzizi-profile-page-layout.tsx). Changed for this app: body text
 * meets Mzizi's own 17px floor, long names wrap, the open tab is announced,
 * and the parts for public profiles (cover photo, trust, stats, follow) are
 * left out, because nobody but the person sees this one.
 */
export interface ProfileTab<Id extends string> {
  id: Id;
  label: string;
  count?: number;
}

interface MziziProfilePageLayoutProps<Id extends string> {
  name: string;
  subtitle?: string;
  tabs: ProfileTab<Id>[];
  activeTab: Id;
  onTabChange: (id: Id) => void;
  children: ReactNode;
}

export function MziziProfilePageLayout<Id extends string>({
  name,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  children,
}: MziziProfilePageLayoutProps<Id>) {
  return (
    <main
      id="main-content"
      data-slot="mzizi-profile-page-layout"
      className="pb-40 text-[1.0625rem] leading-relaxed text-foreground"
    >
      <div className="h-32 bg-gradient-to-br from-primary/20 to-muted sm:h-40" />
      <div className="relative mx-auto -mt-12 max-w-2xl px-5 sm:px-7">
        <div
          aria-hidden="true"
          className="flex size-24 items-center justify-center rounded-full border-4 border-background bg-primary font-serif text-3xl font-bold text-primary-foreground"
        >
          {name.charAt(0).toUpperCase()}
        </div>
        <h1 className="mt-3 break-words font-serif text-3xl font-bold leading-tight">
          {name}
        </h1>
        {subtitle && (
          <p className="mt-1 break-words text-muted-foreground">{subtitle}</p>
        )}
        <nav
          aria-label="Profile"
          className="mt-6 flex gap-2 overflow-x-auto border-b border-border pt-1"
        >
          {tabs.map(({ id, label, count }) => (
            <button
              key={id}
              type="button"
              aria-current={activeTab === id ? "true" : undefined}
              onClick={() => onTabChange(id)}
              className={cn(
                "min-h-12 shrink-0 rounded-t-xl border-b-2 px-4 font-medium outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring",
                activeTab === id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
              {count ? ` (${count})` : ""}
            </button>
          ))}
        </nav>
        <div className="space-y-5 py-7">{children}</div>
      </div>
    </main>
  );
}
