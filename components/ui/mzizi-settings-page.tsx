import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Mzizi's standard settings page, from mzizi-registry at 4b0ccc9
 * (n6-pages/mzizi-settings-page.tsx). Changed for this app: body text meets
 * Mzizi's own 17px floor, the open section is announced, `action` sits beside
 * the title, and a TV remote can move through it (see use-remote-navigation).
 */
export interface SettingSection<Id extends string> {
  id: Id;
  label: string;
  icon: LucideIcon;
}

interface MziziSettingsPageProps<Id extends string> {
  title: string;
  titleId: string;
  action: ReactNode;
  sections: SettingSection<Id>[];
  activeSection: Id;
  onSectionChange: (id: Id) => void;
  children: ReactNode;
}

export function MziziSettingsPage<Id extends string>({
  title,
  titleId,
  action,
  sections,
  activeSection,
  onSectionChange,
  children,
}: MziziSettingsPageProps<Id>) {
  return (
    <div
      data-slot="mzizi-settings-page"
      className="mx-auto max-w-4xl px-5 py-8 text-[1.0625rem] leading-relaxed text-foreground sm:px-7"
    >
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 id={titleId} className="font-serif text-3xl font-bold">
          {title}
        </h2>
        {action}
      </div>
      <div className="flex flex-col gap-6 md:flex-row md:gap-8">
        <nav aria-label={title} className="min-w-0 shrink-0 md:w-56">
          <div
            data-remote-column
            // The padding leaves room for the focus ring inside the scroller.
            className="-m-1.5 flex gap-2 overflow-x-auto p-1.5 md:flex-col md:overflow-visible"
          >
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                data-remote-row
                aria-current={activeSection === id ? "true" : undefined}
                // A remote shows each section on the way past it.
                onFocus={() => onSectionChange(id)}
                onClick={() => onSectionChange(id)}
                className={cn(
                  "flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-4 font-medium outline-none focus-visible:ring-4 focus-visible:ring-ring",
                  activeSection === id
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </nav>
        <div data-remote-column className="min-w-0 flex-1 space-y-5">
          {children}
        </div>
      </div>
    </div>
  );
}
