import { PanelLeft, Search, User, type Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { BrandMark, type BrandName } from "./app-brand-mark";

/**
 * The header of every Bundu app: the app's name, its sections, and a coloured
 * capsule of round buttons. It follows Mzizi's mzizi-header (4.59.0, 63px on a
 * phone, 70px from 768px), with the same names. Theirs also brings a menu, a
 * theme switch and nine more components, which this app has no use for.
 */
interface HeaderLink {
  label: string;
  href: string;
}

/** The same three in every Bundu app, in this order. */
interface HeaderIcons {
  /** Missing until the app can search. */
  search?: { href: string };
  /** The app's own action. */
  action: HeaderLink & { icon: Icon };
  profile: { href: string };
}

interface MziziHeaderProps {
  appName: string;
  /** What to write beside the mark, where the mark says the rest. */
  shortName?: string;
  brand: BrandName;
  homeHref: string;
  navItems?: HeaderLink[];
  icons?: HeaderIcons;
  /** Where nobody is signed in yet, in place of the icons. */
  signInHref?: string;
  /** The link or button of the page that is open. */
  activeHref?: string;
  /** Opens the sidebar, where someone is signed in. */
  sidebar?: { open: boolean; onOpen: () => void };
  /** Lies over a picture instead of on a page. */
  clear?: boolean;
  dark?: boolean;
  className?: string;
}

const FOCUS =
  "outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring";

export function MziziHeader({
  appName,
  shortName = appName,
  brand,
  homeHref,
  navItems = [],
  icons,
  signInHref,
  activeHref,
  sidebar,
  clear,
  dark,
  className,
}: MziziHeaderProps) {
  const current = (href: string) =>
    href === activeHref ? ("page" as const) : undefined;
  const capsule = icons
    ? [
        ...(icons.search
          ? [{ ...icons.search, label: "Search", icon: Search }]
          : []),
        icons.action,
        { ...icons.profile, label: "Profile", icon: User },
      ]
    : [];
  return (
    <header
      data-slot="mzizi-header"
      data-mode={dark ? "dark" : undefined}
      className={cn(
        "mzizi-page sticky top-0 z-40 shrink-0 pt-[env(safe-area-inset-top)] text-[1.0625rem] text-foreground",
        clear
          ? "bg-linear-to-b from-black/60"
          : "border-b border-border bg-background",
        className,
      )}
    >
      <div className="flex h-[63px] items-center gap-3 pl-[21px] pr-[17px] md:h-[70px] md:px-7">
        {sidebar && (
          <button
            type="button"
            aria-label="Open the menu"
            aria-haspopup="dialog"
            aria-expanded={sidebar.open}
            onClick={sidebar.onOpen}
            className={cn(
              "-ml-2 flex size-[45px] shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
              FOCUS,
            )}
          >
            <PanelLeft className="size-6" />
          </button>
        )}
        <a
          href={homeHref}
          aria-label={appName}
          className={cn(
            "-ml-1 flex min-h-[45px] min-w-0 items-center gap-3 rounded-full pl-1 pr-3",
            FOCUS,
          )}
        >
          <BrandMark brand={brand} dark={dark} decorative />
          {/* A narrow phone has room for the mark, not for both. */}
          <span className="line-clamp-2 max-[24rem]:hidden font-serif text-xl font-bold leading-tight">
            {shortName}
          </span>
        </a>
        <div className="flex min-w-0 flex-1 justify-center">
          {navItems.length > 0 && (
            <nav aria-label="Sections" className="flex gap-1 max-md:hidden">
              {navItems.map(({ label, href }) => (
                <a
                  key={href}
                  href={href}
                  aria-current={current(href)}
                  className={cn(
                    "flex min-h-[45px] items-center rounded-full px-[17px] font-medium hover:bg-muted hover:text-foreground",
                    current(href)
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground",
                    FOCUS,
                  )}
                >
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>
        {signInHref && (
          <a
            href={signInHref}
            className={cn(
              "flex min-h-[45px] shrink-0 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground",
              FOCUS,
              "focus-visible:ring-primary-foreground",
            )}
          >
            Sign in
          </a>
        )}
        {capsule.length > 0 && (
          <div className="flex shrink-0 gap-[3px] rounded-full bg-primary p-[3px] text-primary-foreground">
            {capsule.map(({ label, href, icon: Icon }) => (
              <a
                key={href}
                href={href}
                aria-label={label}
                title={label}
                aria-current={current(href)}
                className={cn(
                  "flex size-[45px] items-center justify-center rounded-full hover:bg-primary-foreground/20",
                  current(href) && "bg-primary-foreground/20",
                  FOCUS,
                  "focus-visible:ring-primary-foreground",
                )}
              >
                <Icon className="size-[23px]" />
              </a>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
