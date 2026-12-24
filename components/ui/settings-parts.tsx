import type { LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The cards and rows Mzizi's settings and profile pages are filled with. */

const RING =
  "outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const CONTROL = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:opacity-60 ${RING}`;

export const BUTTON = {
  primary: `${CONTROL} bg-primary text-primary-foreground`,
  outline: `${CONTROL} border border-control-border bg-background text-foreground hover:bg-muted`,
  destructive: `${CONTROL} bg-destructive text-destructive-foreground`,
};

export const INPUT = `min-h-12 min-w-0 rounded-xl border border-control-border bg-background px-4 text-foreground placeholder:text-muted-foreground ${RING}`;

const ROW = `flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-2 text-left font-medium hover:bg-muted ${RING}`;

export function SettingsCard({
  title,
  description,
  takesFocus,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** For a step that replaces another, so a screen reader follows. */
  takesFocus?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) titleRef.current?.focus();
  }, [takesFocus]);
  return (
    <section
      aria-labelledby={id}
      className="space-y-4 rounded-[14px] border border-border bg-card p-5 text-card-foreground"
    >
      <div className="space-y-1">
        <h3
          ref={titleRef}
          id={id}
          tabIndex={takesFocus ? -1 : undefined}
          className="text-xl font-semibold outline-none"
        >
          {title}
        </h3>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Rows line their text up with the card's title, not with their own edge. */
export function SettingsRows({ children }: { children: ReactNode }) {
  return <div className="-mx-4 flex flex-col gap-2">{children}</div>;
}

export function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      data-remote-row
      className={cn(ROW, "justify-between")}
    >
      {label}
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

export function ActionRow({
  icon: Icon,
  label,
  destructive,
  ...target
}: {
  icon: LucideIcon;
  label: string;
  destructive?: boolean;
} & (
  | { href: string; onSelect?: never }
  | { onSelect: () => void; href?: never }
)) {
  const className = cn(ROW, destructive && "text-destructive");
  const content = (
    <>
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {label}
    </>
  );
  return target.href ? (
    <a href={target.href} data-remote-row className={className}>
      {content}
    </a>
  ) : (
    <button
      type="button"
      data-remote-row
      onClick={target.onSelect}
      className={className}
    >
      {content}
    </button>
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
