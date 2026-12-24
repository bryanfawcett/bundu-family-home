"use client";

import { useEffect, useRef } from "react";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { AppNav } from "./app-nav";
import { tellTvApp } from "@/lib/signage/tv-app";
import { cn } from "@/lib/utils";

const goBack = () => window.location.replace(DISPLAY_PATH);

interface BackToDisplayProps {
  /** Also shows in a browser, for pages that settings opens in the same tab. */
  inBrowser?: boolean;
  onDark?: boolean;
}

/**
 * The way back to the display from another page. In the TV app OK or Back
 * leaves, and up and down scroll. A phone gets the app's own navigation.
 */
export function BackToDisplay({ inBrowser, onDark }: BackToDisplayProps) {
  const tvApp = useTvApp();
  const phoneApp = usePhoneApp();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!tvApp) return;
    buttonRef.current?.focus();
    // The app then sends Back here as Escape instead of leaving for the TV's
    // home screen, exactly as it does for open settings.
    tellTvApp({ type: "settings", open: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") goBack();
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      buttonRef.current?.focus({ preventScroll: true });
      const step = window.innerHeight * 0.6;
      window.scrollBy({ top: event.key === "ArrowUp" ? -step : step });
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tvApp]);

  if (phoneApp || (!tvApp && !inBrowser)) return null;
  const bar = (
    <div
      className={cn(
        !tvApp && "max-md:hidden",
        "fixed inset-x-0 bottom-0 flex justify-center border-t pb-[5vmin] pt-[2.5vmin]",
        onDark ? "border-stone-700 bg-stone-950" : "border-border bg-card",
      )}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={goBack}
        className={cn(
          "min-h-12 rounded-full px-[1.5em] text-[clamp(1.125rem,3vmin,2.5rem)] font-semibold outline-none focus:ring-4 focus:ring-offset-2",
          onDark
            ? "bg-stone-50 text-stone-950 focus:ring-purple-300 focus:ring-offset-stone-950"
            : "bg-primary text-primary-foreground focus:ring-ring",
        )}
      >
        {tvApp ? "Press OK to go back" : "Back to the family home"}
      </button>
    </div>
  );
  return (
    <>
      {bar}
      <AppNav dark={onDark} />
    </>
  );
}
