"use client";

import { ChevronRight, type Icon } from "@/components/ui/icons";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { BUTTON, INPUT, RING } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** The cards and rows Mzizi's settings and profile pages are filled with. */

export { BUTTON, INPUT };

const ROW = `flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-2 text-left font-medium hover:bg-muted ${RING}`;

/** True where a section has a title of its own above its cards. */
export const InSection = createContext(false);

export function SettingsCard({
  title,
  description,
  takesFocus,
  children,
}: {
  /** Left out where the page's own heading says it. */
  title?: string;
  description?: ReactNode;
  /** For a step that replaces another, so a screen reader follows. */
  takesFocus?: boolean;
  children?: ReactNode;
}) {
  const Heading = useContext(InSection) ? "h3" : "h2";
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) titleRef.current?.focus();
  }, [takesFocus]);
  return (
    <section
      aria-labelledby={title && id}
      className={cn(
        "space-y-4 rounded-[14px] border border-border bg-card px-5 text-card-foreground",
        title ? "py-5" : "py-2",
      )}
    >
      {title && (
        <div className="space-y-1">
          <Heading
            ref={titleRef}
            id={id}
            tabIndex={takesFocus ? -1 : undefined}
            className="text-[1.18em] font-semibold leading-snug outline-none"
          >
            {title}
          </Heading>
          {description && (
            <p className="text-muted-foreground">{description}</p>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Rows edge to edge in a card, under a small quiet title, as on Mzizi's profile
 * and settings pages (SettingsSection of settings-layout, 4.57.0).
 */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  /** Under the card, for what the rows leave open. */
  description?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-2">
      <h2 id={id} className="px-1 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      <div className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card *:rounded-none *:focus-visible:ring-inset *:focus-visible:ring-offset-0">
        {children}
      </div>
      {description && (
        <p className="px-1 text-muted-foreground">{description}</p>
      )}
    </section>
  );
}

/** Rows line their text up with the card's title, not with their own edge. */
export function SettingsRows({ children }: { children: ReactNode }) {
  return <div className="-mx-4 flex flex-col gap-2">{children}</div>;
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  /** What it does, in a line. */
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-labelledby={id}
      aria-describedby={description && `${id}-does`}
      aria-checked={checked}
      onClick={onChange}
      data-remote-row
      className={cn(ROW, "justify-between")}
    >
      <span className="min-w-0">
        <span id={id} className="block">
          {label}
        </span>
        {description && (
          <span
            id={`${id}-does`}
            className="block text-base font-normal leading-normal text-muted-foreground"
          >
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center gap-3 text-muted-foreground"
      >
        {checked ? "On" : "Off"}
        <span
          className={cn(
            "flex h-7 w-11 items-center rounded-full border transition-colors",
            checked
              ? "border-primary bg-primary"
              : "border-control-border bg-background",
          )}
        >
          <span
            className={cn(
              "h-5 w-5 rounded-full transition-transform",
              checked
                ? "translate-x-5 bg-primary-foreground"
                : "translate-x-0.5 bg-control-border",
            )}
          />
        </span>
      </span>
    </button>
  );
}

/**
 * A row that opens a page or does something, shaped like Mzizi's
 * SettingsLinkRow so that it can be swapped once that is released.
 */
export function SettingsLinkRow({
  icon: Icon,
  label,
  value,
  tone,
  section,
  ...target
}: {
  icon: Icon;
  label: string;
  /** What it leads to or stands on now, under the label. */
  value?: string;
  tone?: "danger";
  /** The section it opens on this page, which gives the focus back to it. */
  section?: string;
} & (
  { href: string; onClick?: never } | { onClick: () => void; href?: never }
)) {
  const row = {
    "data-remote-row": true,
    "data-section": section,
    className: cn(ROW, tone && "text-destructive"),
    children: (
      <>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block">{label}</span>
          {value && (
            <span className="block font-normal leading-normal text-muted-foreground">
              {value}
            </span>
          )}
        </span>
        {target.href && !tone && (
          <ChevronRight
            className="h-5 w-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </>
    ),
  };
  return target.href ? (
    <a href={target.href} {...row} />
  ) : (
    <button type="button" onClick={target.onClick} {...row} />
  );
}

/** One choice out of a few, as pills. */
export function ChoicePills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; name: string }[];
  /** Null until someone chooses. */
  value: T | null;
  onChange: (id: T) => void;
}) {
  return (
    <div data-remote-row className="flex flex-wrap gap-3">
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={value === id ? BUTTON.primary : BUTTON.outline}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
