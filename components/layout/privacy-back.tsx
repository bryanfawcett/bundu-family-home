"use client";

import { useEffect, useRef } from "react";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { tellTvApp } from "@/lib/signage/tv-app";

const goBack = () => window.location.replace(DISPLAY_PATH);

/**
 * The way back to the display from a page of text in the TV app: OK or Back
 * leaves, up and down scroll. A browser has its own way back, so it gets none.
 */
export function PrivacyBack() {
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
    <div className="fixed inset-x-0 bottom-0 flex justify-center border-t border-stone-300 bg-stone-50 pb-[5vmin] pt-[2.5vmin]">
      <button
        ref={buttonRef}
        type="button"
        onClick={goBack}
        className="min-h-12 rounded-full bg-stone-950 px-[1.5em] text-[clamp(1.125rem,3vmin,2.5rem)] font-semibold text-stone-50 outline-none focus:ring-4 focus:ring-purple-600 focus:ring-offset-2"
      >
        Press OK to go back
      </button>
    </div>
  );
}
