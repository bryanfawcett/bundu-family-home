"use client";

import { useEffect, useRef } from "react";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { tellTvApp } from "@/lib/signage/tv-app";
import { cn } from "@/lib/utils";

const goBack = () => window.location.replace(DISPLAY_PATH);

/**
 * The way back to the display from another page on a TV. OK or Back leaves, and
 * up and down scroll. Everything else has the header.
 */
export function BackToDisplay({ onDark }: { onDark?: boolean }) {
  const tvApp = useTvApp();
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

  if (!tvApp) return null;
  return (
    <div
      className={cn(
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
            ? "bg-stone-50 text-stone-950 focus:ring-display-ring focus:ring-offset-stone-950"
            : "bg-primary text-primary-foreground focus:ring-ring",
        )}
      >
        Press OK to go back
      </button>
    </div>
  );
}
