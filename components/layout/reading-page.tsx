import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BackToDisplay } from "./back-to-display";
import { HomeLink } from "./home-link";

/**
 * The page behind everything that is read or filled in from top to bottom:
 * guides, support, privacy, themes and installing.
 */
export function ReadingPage({
  title,
  intro,
  back,
  forTv,
  className,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /**
   * `home` is a link at the top. `display` is the bar at the bottom, for the
   * pages that signed-in people open from the display or the phone menu.
   */
  back?: "home" | "display";
  /** Opened on a TV as well, so it is big enough and a remote can leave it. */
  forTv?: boolean;
  /** For the content, such as closer spacing between cards. */
  className?: string;
  children: ReactNode;
}) {
  const size = forTv
    ? "max-w-[42em] text-[clamp(1.0625rem,3vmin,2.5rem)]"
    : "max-w-2xl text-[1.0625rem]";
  return (
    <div className="mzizi-page min-h-screen bg-background text-foreground">
      {back === "home" && (
        <nav
          aria-label="Main"
          className={cn(
            "mx-auto px-1.5 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4",
            size,
          )}
        >
          <HomeLink />
        </nav>
      )}
      {(back === "display" || forTv) && (
        <BackToDisplay inBrowser={back === "display"} />
      )}
      <main
        id="main-content"
        className={cn(
          "mx-auto space-y-10 px-[17px] pb-40 pt-7 leading-relaxed sm:px-7",
          size,
          className,
        )}
      >
        <header className="space-y-4">
          <h1 className="font-serif! text-[2.05em] font-semibold leading-tight">
            {title}
          </h1>
          {intro}
        </header>
        {children}
      </main>
    </div>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h2 className="font-serif! text-[1.5em] font-semibold leading-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}
