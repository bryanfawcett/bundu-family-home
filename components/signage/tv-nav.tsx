import type { Ref } from "react";
import {
  BookOpen,
  House,
  MessageCircle,
  Palette,
  PanelLeft,
  Settings,
  TrendingUp,
  User,
  Video,
  type Icon,
} from "@/components/ui/icons";
import { TV_CALL_PATH } from "@/lib/calls/protocol";
import { MESSAGES_PATH } from "@/lib/family/messages";
import type { SettingsSection } from "@/components/settings/sections";

interface TvItem {
  label: string;
  icon: Icon;
  href?: string;
  onSelect?: () => void;
}

interface TvNavProps {
  /** Where the remote starts, and goes back to. */
  homeRef: Ref<HTMLButtonElement>;
  onHome: () => void;
  onSettings: (section: SettingsSection) => void;
  /** Back leaves the sidebar instead of the app. */
  onSidebar: (open: boolean) => void;
}

const ITEM =
  "flex min-h-12 items-center gap-3 whitespace-nowrap rounded-full px-5 text-[1.0625rem] font-semibold outline-none focus:bg-stone-50 focus:text-stone-950 focus:ring-4 focus:ring-display-ring";

function Item({
  label,
  icon: Icon,
  href,
  onSelect,
  first,
  className = "",
}: TvItem & { first?: Ref<HTMLButtonElement>; className?: string }) {
  const content = (
    <>
      <Icon className="size-6 shrink-0" />
      {label}
    </>
  );
  return href ? (
    <a href={href} className={`${ITEM} ${className}`}>
      {content}
    </a>
  ) : (
    <button
      ref={first}
      type="button"
      aria-current={label === "Home" ? "page" : undefined}
      onClick={onSelect}
      className={`${ITEM} ${className}`}
    >
      {content}
    </button>
  );
}

/**
 * The TV's own way around, for a remote: a bar with the sections of the phone
 * menu, and past its left end a sidebar with everything. Left opens the
 * sidebar, right or Back closes it. moveFocus knows both by their columns.
 */
export function TvNav({ homeRef, onHome, onSettings, onSidebar }: TvNavProps) {
  const home = { label: "Home", icon: House, onSelect: onHome };
  const family = { label: "Family", icon: MessageCircle, href: MESSAGES_PATH };
  const call = { label: "Call", icon: Video, href: TV_CALL_PATH };
  const themes = {
    label: "Themes",
    icon: Palette,
    onSelect: () => onSettings("theme"),
  };
  const profile = {
    label: "Profile",
    icon: User,
    onSelect: () => onSettings("account"),
  };

  return (
    <>
      <nav
        aria-label="Everything in the app"
        data-remote-column="alone"
        onFocus={() => onSidebar(true)}
        onBlur={() => onSidebar(false)}
        // Some TVs cut off the outer 5% of the picture.
        className="absolute inset-y-0 left-0 z-30 flex w-96 -translate-x-full flex-col justify-center gap-1.5 bg-stone-950 pl-16 pr-7 text-stone-50 transition-transform focus-within:translate-x-0 motion-reduce:transition-none"
      >
        {[
          profile,
          home,
          { ...family, label: "Family messages" },
          { ...call, label: "Family call" },
          themes,
          {
            label: "Settings",
            icon: Settings,
            onSelect: () => onSettings("theme"),
          },
          { label: "Stock prices", icon: TrendingUp, href: "/stocks" },
          { label: "Help", icon: BookOpen, href: "/help/tv" },
        ].map((item, i) => (
          <div key={item.label} data-remote-row className={i ? "" : "mb-5"}>
            <Item {...item} className="w-full" />
          </div>
        ))}
      </nav>
      <nav
        aria-label="Main"
        data-remote-column
        className="absolute bottom-9 left-1/2 z-20 -translate-x-1/2"
      >
        <div
          data-remote-row
          className="flex h-16 items-center gap-1 rounded-full border border-stone-700 bg-stone-900 px-2 text-stone-50 shadow-lg"
        >
          {/* Shows that there is more to the left. */}
          <PanelLeft className="ml-3 mr-2 size-6 text-stone-300" />
          <Item {...home} first={homeRef} />
          <Item {...family} />
          <Item {...call} />
          <Item {...themes} />
          <Item {...profile} />
        </div>
      </nav>
    </>
  );
}
