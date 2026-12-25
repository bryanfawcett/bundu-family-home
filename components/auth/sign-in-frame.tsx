import type { ReactNode, Ref } from "react";
import { Scenery } from "@/components/themes/scenery";
import { LANDING_PATH } from "@/lib/auth/paths";
import { cn } from "@/lib/utils";

/**
 * Every step of signing in: a card over the savanna. On an upright phone the
 * card is the lower part of the screen. Sizes follow the screen's, because a TV
 * may report 1920 or only 960 pixels across and is read from the sofa.
 */
export function SignInFrame({
  ref,
  wide,
  children,
}: {
  ref?: Ref<HTMLElement>;
  /** For the TV's code, which leaves no room for the name above it. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      ref={ref}
      className={cn(
        "mzizi-page relative isolate flex min-h-screen bg-page-auth supports-[height:1svh]:min-h-svh text-[clamp(1.0625rem,2.6vmin,2.5rem)] text-foreground",
        wide
          ? "items-center justify-center p-[4vmin]"
          : "items-center px-[max(1.5rem,7vw)] py-10 max-md:portrait:items-end max-md:portrait:p-0",
      )}
    >
      <Scenery
        place="savanna"
        className={cn(
          "-z-10",
          // The card covers the rest, and the tree stands in the middle.
          !wide &&
            "max-md:portrait:bottom-auto max-md:portrait:-left-[60vw] max-md:portrait:h-[62svh]",
        )}
      />
      <div
        className={cn(
          "bg-background shadow-2xl",
          wide
            ? "rounded-[3vmin] p-[5vmin]"
            : "w-full max-w-[max(27rem,58vmin)] rounded-[28px] p-[1.9em] max-md:portrait:max-w-none max-md:portrait:rounded-b-none max-md:portrait:pb-[calc(env(safe-area-inset-bottom)+1.5rem)]",
        )}
      >
        {!wide && (
          <a
            href={LANDING_PATH}
            className="-ml-1 mb-[1.25em] inline-flex min-h-12 items-center gap-[0.6em] rounded-full pl-1 pr-3 outline-none focus-visible:ring-4 focus-visible:ring-ring"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a small static mark, already sized */}
            <img
              src="/icons/bundu-family-light.png"
              alt=""
              width={48}
              height={48}
              className="size-[2.4em]"
            />
            <span className="font-serif text-[1.2em] font-bold">
              Bundu Family
            </span>
          </a>
        )}
        {children}
      </div>
    </main>
  );
}
