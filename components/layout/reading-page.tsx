import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BackToDisplay } from "./back-to-display";
import { AppHeader, AppNav } from "./app-nav";

/**
 * The page behind everything that is read or filled in from top to bottom:
 * guides, support, privacy, themes and installing.
 */
export function ReadingPage({
  title,
  intro,
  signedOut,
  forTv,
  className,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Anyone can open it, so it leaves out the sections of the family. */
  signedOut?: boolean;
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
      <AppHeader signedOut={signedOut} />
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
      {!signedOut && <AppNav />}
      <BackToDisplay />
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
