import type { ReactNode } from "react";
import { X, type Icon } from "@/components/ui/icons";
import { InSection } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/**
 * A page of sections with a rail beside them, for a TV remote: up and down
 * show each section, right goes into it (see use-remote-navigation).
 * TODO(mzizi): Mzizi's Profile and Settings pages have tabs, and nothing yet
 * for a TV. Offer this one there.
 */
export interface PageSection<Id extends string> {
  id: Id;
  label: string;
  icon: Icon;
}

export function MziziSectionsPage<Id extends string>({
  title,
  titleId,
  sections,
  active,
  onSectionChange,
  onClose,
  description,
  scale = 1,
  children,
}: {
  title: string;
  titleId?: string;
  sections: PageSection<Id>[];
  active: Id;
  onSectionChange: (id: Id) => void;
  onClose: () => void;
  description?: ReactNode;
  scale?: number;
  children: ReactNode;
}) {
  const screenHeight = `calc(100dvh / ${scale})`;
  return (
    <div
      data-slot="mzizi-sections-page"
      style={{ zoom: scale, minHeight: screenHeight }}
      className="flex text-[1.0625rem] leading-relaxed text-foreground"
    >
      <div className="w-80 shrink-0 border-r border-border bg-card">
        <div
          style={{ maxHeight: screenHeight }}
          className="sticky top-0 space-y-5 overflow-y-auto px-[17px] py-5"
        >
          <div className="flex items-center justify-between gap-3 pl-3">
            <h1
              id={titleId}
              className="font-serif! text-2xl font-bold leading-tight"
            >
              {title}
            </h1>
            <button
              type="button"
              data-remote-row
              onClick={onClose}
              className={BUTTON.outline}
            >
              <X className="size-5" aria-hidden="true" />
              Close
            </button>
          </div>
          <nav aria-label={`${title} sections`} data-remote-column>
            <ul className="space-y-1">
              {sections.map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <button
                    type="button"
                    data-remote-row
                    aria-current={id === active ? "page" : undefined}
                    // A remote shows each section on the way past it.
                    onFocus={() => onSectionChange(id)}
                    onClick={() => onSectionChange(id)}
                    className={cn(
                      "flex min-h-[45px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left font-medium outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring",
                      id === active
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-5 shrink-0" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <div className="min-w-0 flex-1 px-7 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-7 lg:px-[35px]">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="space-y-1">
            <h2 className="font-serif! text-[1.875rem] font-bold leading-tight">
              {sections.find(({ id }) => id === active)?.label}
            </h2>
            {description && (
              <p className="text-muted-foreground">{description}</p>
            )}
          </div>
          <div data-remote-column className="space-y-5">
            <InSection value>{children}</InSection>
          </div>
        </div>
      </div>
    </div>
  );
}
