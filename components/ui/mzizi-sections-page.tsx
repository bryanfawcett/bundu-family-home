import { ChevronLeft, ChevronRight, X, type Icon } from "@/components/ui/icons";
import type { ReactNode, Ref } from "react";
import { BOTTOM_NAV_CLEARANCE } from "@/components/ui/mzizi-bottom-nav";
import { BUTTON } from "@/components/ui/settings-parts";
import { cn } from "@/lib/utils";

/**
 * A page of sections with a rail beside them, for settings and the profile.
 * TODO(mzizi): the registry has no release of this layout yet. It follows the
 * settings page of nyuchi/toddle-enhancement-extension
 * (src/pages/options/SettingsPage.tsx), which mzizi-settings-page and
 * mzizi-profile-page-layout are to adopt. Swap it for theirs then. Kept from
 * this app: a TV remote can move through it (see use-remote-navigation), and a
 * phone shows the rail as a page of its own, because its menu is at the bottom.
 */
export interface PageSection<Id extends string> {
  id: Id;
  label: string;
  icon: Icon;
  /** For a section that has an address, here or on another page. */
  href?: string;
}

export interface SectionGroup<Id extends string> {
  label?: string;
  sections: PageSection<Id>[];
}

interface MziziSectionsPageProps<Id extends string> {
  /** Across the top, over the list and the section. */
  header?: ReactNode;
  /** On a larger screen: the whole list, or only its icons. */
  sidebarOpen: boolean;
  title: string;
  titleId?: string;
  /** Under the title, such as who is signed in. */
  lead?: ReactNode;
  groups: SectionGroup<Id>[];
  active: Id;
  /** For the sections without an address. */
  onSectionChange?: (id: Id) => void;
  /** On a phone: whether the section shows, or the list of them. */
  open: boolean;
  /** On a phone: the way from a section to the list. */
  back: { label: string; href: string };
  close: { href: string } | { onSelect: () => void };
  /** Below the sections, such as signing out. */
  footer?: ReactNode;
  description?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  /** Makes the page larger on screens that report more pixels. */
  scale?: number;
  children: ReactNode;
}

const RAIL_ROW =
  "flex min-h-[45px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left font-medium outline-none focus-visible:ring-4 focus-visible:ring-ring max-md:min-h-14 max-md:px-4";

export function MziziSectionsPage<Id extends string>({
  header,
  sidebarOpen,
  title,
  titleId,
  lead,
  groups,
  active,
  onSectionChange,
  open,
  back,
  close,
  footer,
  description,
  headingRef,
  scale = 1,
  children,
}: MziziSectionsPageProps<Id>) {
  const heading = groups
    .flatMap(({ sections }) => sections)
    .find(({ id }) => id === active)?.label;
  const hideLabel = sidebarOpen ? undefined : "md:sr-only";
  const closeLabel = (
    <>
      <X className="size-5" aria-hidden="true" />
      <span className={hideLabel}>Close</span>
    </>
  );
  const closeClass = cn(
    BUTTON.outline,
    "max-md:hidden",
    !sidebarOpen && "size-[45px] min-h-0 shrink-0 p-0",
  );
  const screenHeight = `calc(100dvh / ${scale})`;

  return (
    <div
      data-slot="mzizi-sections-page"
      style={{ zoom: scale, minHeight: screenHeight }}
      className="flex flex-col text-[1.0625rem] leading-relaxed text-foreground"
    >
      {header}
      <div className="flex flex-1">
        <div
          className={cn(
            "w-full shrink-0 md:border-r md:border-border md:bg-card",
            sidebarOpen ? "md:w-80" : "md:w-20",
            open && "max-md:hidden",
          )}
        >
          <div
            style={{
              // The bar at the top stays, so the list starts below it.
              ["--top" as string]: header ? "71px" : "0px",
              maxHeight: `calc(${screenHeight} - var(--top))`,
            }}
            className={cn(
              "space-y-5 px-[17px] pt-7 md:sticky md:top-(--top) md:overflow-y-auto md:py-5",
              BOTTOM_NAV_CLEARANCE,
            )}
          >
            <div
              className={cn(
                "flex items-center justify-between gap-3",
                sidebarOpen && "md:pl-3",
              )}
            >
              <h1
                id={titleId}
                className={cn(
                  "font-serif! text-[2.1875rem] font-bold leading-tight md:text-2xl",
                  hideLabel,
                )}
              >
                {title}
              </h1>
              {"href" in close ? (
                <a href={close.href} className={closeClass}>
                  {closeLabel}
                </a>
              ) : (
                <button
                  type="button"
                  data-remote-row
                  onClick={close.onSelect}
                  className={closeClass}
                >
                  {closeLabel}
                </button>
              )}
            </div>
            {lead && <div className={hideLabel && "md:hidden"}>{lead}</div>}
            <nav
              aria-label={`${title} sections`}
              data-remote-column
              className="space-y-5"
            >
              {groups.map(({ label, sections }, i) => (
                <div key={label ?? i}>
                  {label && (
                    <p
                      className={cn(
                        "px-3 pb-1.5 text-sm font-semibold text-muted-foreground",
                        hideLabel,
                      )}
                    >
                      {label}
                    </p>
                  )}
                  <ul className="max-md:overflow-hidden max-md:rounded-[14px] max-md:border max-md:border-border max-md:bg-card md:space-y-1">
                    {sections.map(({ id, label: name, icon: Icon, href }) => {
                      const current = id === active;
                      const row = {
                        "data-remote-row": true,
                        "aria-current": current ? ("page" as const) : undefined,
                        title: sidebarOpen ? undefined : name,
                        className: cn(
                          RAIL_ROW,
                          "hover:bg-muted max-md:rounded-none max-md:focus-visible:ring-inset",
                          // A phone shows the list or the section, never both.
                          current
                            ? "md:bg-muted md:text-foreground"
                            : "md:text-muted-foreground md:hover:text-foreground",
                        ),
                        children: (
                          <>
                            <Icon className="size-5 shrink-0" aria-hidden />
                            <span className={cn("min-w-0 flex-1", hideLabel)}>
                              {name}
                            </span>
                            <ChevronRight
                              className="size-5 shrink-0 text-muted-foreground md:hidden"
                              aria-hidden
                            />
                          </>
                        ),
                      };
                      return (
                        <li
                          key={id}
                          className="max-md:border-b max-md:border-border max-md:last:border-b-0"
                        >
                          {href ? (
                            <a href={href} {...row} />
                          ) : (
                            <button
                              type="button"
                              // A remote shows each section on the way past it.
                              onFocus={() => onSectionChange?.(id)}
                              onClick={() => onSectionChange?.(id)}
                              {...row}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {footer && (
                <div className={cn("md:-mx-1", hideLabel && "md:hidden")}>
                  {footer}
                </div>
              )}
            </nav>
          </div>
        </div>
        <div
          className={cn(
            "min-w-0 flex-1 px-[17px] pt-5 md:px-7 md:py-7 lg:px-[35px]",
            BOTTOM_NAV_CLEARANCE,
            !open && "max-md:hidden",
          )}
        >
          <div className="mx-auto max-w-3xl space-y-5">
            <a
              href={back.href}
              className="-ml-2 inline-flex min-h-[45px] items-center gap-1 rounded-full pr-4 font-semibold text-primary outline-none focus-visible:ring-4 focus-visible:ring-ring md:hidden"
            >
              <ChevronLeft className="size-6" aria-hidden="true" />
              {back.label}
            </a>
            <div className="space-y-1">
              <h2
                ref={headingRef}
                tabIndex={-1}
                className="font-serif! text-[1.875rem] font-bold leading-tight outline-none"
              >
                {heading}
              </h2>
              {description && (
                <p className="text-muted-foreground">{description}</p>
              )}
            </div>
            {/* After the way back, which a remote never needs. */}
            <div data-remote-column className="space-y-5">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
