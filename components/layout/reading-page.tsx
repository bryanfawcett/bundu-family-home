import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BackToDisplay } from "./back-to-display";
import { AppHeader, AppNav } from "./app-nav";
import { ChevronLeft } from "@/components/ui/icons";
import { BACK_LINK } from "@/components/ui/styles";

/** The way up from a page that belongs to another one. */
export type Back = { label: string } & (
  | { href: string; onSelect?: never }
  | { onSelect: () => void; href?: never }
);

/**
 * The title and the content of a page, in the middle and clear of the phone's
 * bar. ReadingPage has the header and the bar around it.
 */
export function PageBody({
  title,
  intro,
  back,
  className,
  children,
}: {
  title: string;
  intro?: ReactNode;
  back?: Back;
  className?: string;
  children: ReactNode;
}) {
  const up = back && {
    className: BACK_LINK,
    children: (
      <>
        <ChevronLeft className="size-6" aria-hidden="true" />
        {back.label}
      </>
    ),
  };
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-2xl space-y-5 px-[17px] pb-40 pt-7 text-[1.0625rem] leading-relaxed sm:px-7",
        className,
      )}
    >
      <header className="space-y-4">
        {back &&
          (back.href ? (
            <a href={back.href} {...up} />
          ) : (
            <button type="button" onClick={back.onSelect} {...up} />
          ))}
        <h1 className="font-serif! text-[2.05em] font-semibold leading-tight">
          {title}
        </h1>
        {intro}
      </header>
      {children}
    </div>
  );
}

/**
 * The page behind everything that is read or filled in from top to bottom:
 * guides, support, privacy, themes, calls, stock prices and installing.
 */
export function ReadingPage({
  title,
  intro,
  back,
  signedOut,
  forTv,
  dark,
  className,
  children,
}: {
  title: string;
  intro?: ReactNode;
  back?: Back;
  /** Anyone can open it, so it leaves out the sections of the family. */
  signedOut?: boolean;
  /** Opened on a TV as well, so it is big enough and a remote can leave it. */
  forTv?: boolean;
  dark?: boolean;
  /** For the content, such as closer spacing between cards. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-mode={dark ? "dark" : undefined}
      className="mzizi-page min-h-screen bg-background text-foreground"
    >
      <AppHeader signedOut={signedOut} dark={dark} />
      <main id="main-content">
        <PageBody
          title={title}
          intro={intro}
          back={back}
          className={cn(
            "space-y-10",
            forTv && "max-w-[42em] text-[clamp(1.0625rem,3vmin,2.5rem)]",
            className,
          )}
        >
          {children}
        </PageBody>
      </main>
      {!signedOut && <AppNav dark={dark} />}
      <BackToDisplay onDark={dark} />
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
