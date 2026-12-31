"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X, type Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { BrandMark, type BrandName } from "./app-brand-mark";

/**
 * The list of everywhere in the app, opened by the icon in the header. It
 * slides over the page. It follows Mzizi's mzizi-sidebar (4.59.0), with the same
 * names, without the shadcn sidebar that theirs is built on.
 */
export interface SidebarItem {
  label: string;
  href: string;
  icon: Icon;
}

export interface SidebarSection {
  label?: string;
  items: SidebarItem[];
}

interface MziziSidebarProps {
  sections: SidebarSection[];
  brand: BrandName;
  appName: string;
  footer?: ReactNode;
  activeHref?: string;
  dark?: boolean;
  onClose: () => void;
}

const FOCUS =
  "outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring";

/** Render it only while it is open. */
export function MziziSidebar({
  sections,
  brand,
  appName,
  footer,
  activeHref,
  dark,
  onClose,
}: MziziSidebarProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogRef.current?.showModal(), []);
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-label="Menu"
      data-slot="mzizi-sidebar"
      data-mode={dark ? "dark" : undefined}
      onClose={onClose}
      // Beside the list is outside it.
      onClick={(event) => event.target === event.currentTarget && close()}
      // Escape closes this, not also the page behind it.
      onKeyDown={(event) => event.stopPropagation()}
      className="mzizi-page m-0 h-dvh max-h-none w-80 max-w-[85vw] border-r border-border bg-card p-0 text-[1.0625rem] text-foreground shadow-xl transition-transform backdrop:bg-black/50 open:left-1.5 motion-reduce:transition-none starting:open:-translate-x-full"
    >
      <div className="flex min-h-full flex-col gap-5 px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
        <div className="flex h-[63px] shrink-0 items-center justify-between gap-3 pl-3 md:h-[70px]">
          <span className="flex min-w-0 items-center gap-3 font-serif text-xl font-bold leading-tight">
            <BrandMark brand={brand} dark={dark} decorative />
            {appName}
          </span>
          <button
            type="button"
            aria-label="Close the menu"
            onClick={close}
            className={cn(
              "flex size-[45px] shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
              FOCUS,
            )}
          >
            <X className="size-6" />
          </button>
        </div>
        <nav aria-label="Everything in the app" className="flex-1 space-y-5">
          {sections.map(({ label, items }, i) => (
            <div key={label ?? i}>
              {label && (
                <p className="px-3 pb-1.5 text-sm font-semibold text-muted-foreground">
                  {label}
                </p>
              )}
              <ul className="space-y-1">
                {items.map(({ label: name, href, icon: Icon }) => (
                  <li key={href}>
                    <a
                      href={href}
                      aria-current={href === activeHref ? "page" : undefined}
                      className={cn(
                        "flex min-h-[45px] items-center gap-3 rounded-xl px-3 py-2 font-medium hover:bg-muted hover:text-foreground",
                        href === activeHref
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground",
                        FOCUS,
                      )}
                    >
                      <Icon className="size-5 shrink-0" />
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {footer}
      </div>
    </dialog>
  );
}
