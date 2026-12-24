"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { MessageCircle, Settings, Video } from "@/components/ui/icons";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useLight } from "@/lib/hooks/use-light";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { moveFocus } from "@/lib/hooks/use-remote-navigation";
import { useScreenSaver } from "@/lib/hooks/use-screen-saver";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { tellTvApp, tellTvAppReady } from "@/lib/signage/tv-app";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { TV_CALL_PATH } from "@/lib/calls/protocol";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { useFamilyColours } from "@/components/themes/family/family-theme";
import { themeParts } from "@/components/themes/theme-parts";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { WidgetOverlay } from "./widget-overlay";
import { ScreenSaver } from "./screen-saver";
import { settingsSectionFrom } from "@/components/settings/sections";
import { SettingsOverlay } from "./settings-overlay";
import { shouldRedetect, shouldReplaceLocation } from "@/lib/signage/location";
import { detectSignageLocation } from "@/lib/signage/detect-location";

// Base resolution the UI is designed for
// Using a higher base to make text larger on all screens
const BASE_WIDTH = 1280;
/** From this width on, a browser shows everything a little bigger. */
const WEB_WIDTH = 1600;

const PILL =
  "flex min-h-12 items-center gap-3 whitespace-nowrap rounded-full bg-stone-50 px-6 text-base font-semibold text-stone-950 outline-none focus:ring-4 focus:ring-display-ring";

export function SignageDashboard() {
  const { toggle: toggleFullscreen } = useFullscreen();
  const setWeatherLocation = useSignageStore((s) => s.setWeatherLocation);
  const theme = useSignageStore((s) => s.theme);
  const { Backdrop } = themeParts(theme);
  const familyColours = useFamilyColours();
  const light = useLight();
  const tvApp = useTvApp();
  // A TV app must let the TV's own screen saver start unless someone chose
  // otherwise. A browser display stays on, as it always has.
  const keepScreenOn = useSignageStore((s) => s.keepScreenOn) ?? !tvApp;
  const saver = useScreenSaver(useSignageStore((s) => s.screenSaver) ?? tvApp);
  const holdAwake = keepScreenOn || saver.holdsScreen;
  useWakeLock(holdAwake);

  const displayRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  // The profile page links straight to settings.
  const params = useSearchParams();
  const askedForSettings = params?.has("settings") ?? false;
  // Kept, because the address is cleared straight away.
  const [firstSection] = useState(() =>
    settingsSectionFrom(params?.get("settings")),
  );
  const [showSettings, setShowSettings] = useState(askedForSettings);
  const [idle, setIdle] = useState(false);
  const [scale, setScale] = useState(1);

  // Calculate scale based on screen width
  useEffect(() => {
    const updateScale = () => {
      const width = window.innerWidth;
      // A 1080p TV can report only 960 pixels, so the TV app also scales down.
      // On a big computer screen most of the extra space goes to more words,
      // not bigger ones.
      setScale(
        tvApp
          ? width / BASE_WIDTH
          : Math.min(1.5, Math.max(1, width / WEB_WIDTH)),
      );
    };

    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [tvApp]);

  // Asked for once: the display reloads itself, and must not open them again.
  useEffect(() => {
    if (askedForSettings) window.history.replaceState(null, "", DISPLAY_PATH);
  }, [askedForSettings]);

  // Hide the cursor and the settings button after inactivity
  useEffect(() => {
    let timer: NodeJS.Timeout;

    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), SIGNAGE_CONFIG.CURSOR_HIDE_MS);
    };

    wake();
    const events = ["mousemove", "mousedown", "keydown"] as const;
    for (const event of events) window.addEventListener(event, wake);

    return () => {
      clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, wake);
    };
  }, []);

  // Find the location, without asking for it, unless a manual choice is saved.
  // Fallback locations are never persisted, so they retry here.
  useEffect(() => {
    if (!shouldRedetect(useSignageStore.getState().weatherLocation)) return;

    let cancelled = false;
    detectSignageLocation((location) => {
      if (cancelled) return;
      // Manual choices win; a coarser result never overwrites a finer one.
      const current = useSignageStore.getState().weatherLocation;
      if (shouldReplaceLocation(current, location)) {
        setWeatherLocation(location);
      }
    }).catch((error) => {
      console.error("Failed to auto-detect location:", error);
    });
    return () => {
      cancelled = true;
    };
  }, [setWeatherLocation]);

  // Auto-refresh the page every 30 minutes to keep data fresh
  useEffect(() => {
    const refreshInterval = setInterval(
      () => {
        // Add cache-busting query parameter to force fresh page load
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set("_refresh", Date.now().toString());

        // Reload with cache bypass
        window.location.href = currentUrl.href;
      },
      30 * 60 * 1000,
    ); // 30 minutes

    return () => clearInterval(refreshInterval);
  }, []);

  useEffect(tellTvAppReady, []);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.key !== "Escape") return;
      if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "s" || e.key === "S") {
        setShowSettings((prev) => !prev);
      } else if (e.key === "Escape") {
        setShowSettings(false);
      } else if (e.key === "Enter" || e.key.startsWith("Arrow")) {
        // Whatever took the focus away, a remote must never be left with none.
        if (document.activeElement !== document.body) {
          if (showSettings || !displayRef.current) return;
          if (moveFocus(displayRef.current, e.key)) e.preventDefault();
          return;
        }
        settingsButtonRef.current?.focus();
        if (e.key === "Enter") setShowSettings(true);
      }
    },
    [toggleFullscreen, showSettings],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // OK on a remote opens settings, because this button holds the focus
  // whenever settings are closed.
  useEffect(() => {
    if (!showSettings) settingsButtonRef.current?.focus();
    // The app's Back button closes settings or the screen saver first, and
    // leaves only after that.
    tellTvApp({ type: "settings", open: showSettings || saver.showing });
  }, [showSettings, saver.showing]);

  // Left alone, OK goes back to opening settings, and no ring stays on screen.
  useEffect(() => {
    if (idle && !showSettings) settingsButtonRef.current?.focus();
  }, [idle, showSettings]);

  useEffect(() => {
    // Until the TV app is detected, keepScreenOn still holds a browser's default.
    if (tvApp) tellTvApp({ type: "keep-awake", on: holdAwake });
  }, [tvApp, holdAwake]);

  // It replaces the display, so a TV never has to draw two moving scenes.
  if (saver.showing) return <ScreenSaver />;

  // Main signage display
  return (
    <div
      data-theme={theme}
      data-light={light ?? undefined}
      className={`relative h-full w-full ${idle ? "cursor-none" : ""}`}
      style={{
        ...familyColours,
        // @ts-expect-error CSS custom property
        "--signage-scale": scale,
      }}
    >
      <Backdrop />

      {/* Scale the widget overlay for high-res displays */}
      <div
        ref={displayRef}
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `scale(${scale})`,
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
        }}
      >
        <WidgetOverlay tvApp={tvApp} />
        {/* The header has the rest in a browser, and a phone has the bar below. */}
        <div
          data-remote-row
          className={`absolute bottom-9 left-1/2 z-20 flex -translate-x-1/2 gap-3 transition-opacity ${tvApp ? "" : "max-md:hidden [@media(max-height:30rem)]:bottom-3.5 [@media(max-height:30rem)]:left-3.5 [@media(max-height:30rem)]:translate-x-0"} ${idle || showSettings ? "opacity-0" : ""}`}
        >
          <button
            ref={settingsButtonRef}
            type="button"
            onClick={() => setShowSettings(true)}
            className={PILL}
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
            {tvApp ? "Press OK for settings" : "Settings"}
          </button>
          {tvApp && (
            <>
              <a href={MESSAGES_PATH} className={PILL}>
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                Family messages
              </a>
              <a href={TV_CALL_PATH} className={PILL}>
                <Video className="h-5 w-5" aria-hidden="true" />
                Family call
              </a>
            </>
          )}
        </div>
      </div>

      {/* A phone on its side has no room for it. */}
      {!showSettings && (
        <AppHeader
          clear
          dark
          className={`absolute inset-x-0 transition-opacity [@media(max-height:30rem)]:hidden ${idle ? "md:opacity-0 md:focus-within:opacity-100" : ""}`}
        />
      )}
      {/* Settings overlay */}
      {showSettings && (
        <SettingsOverlay
          first={firstSection}
          scale={Math.max(1, scale)}
          onClose={() => setShowSettings(false)}
        />
      )}
      {/* Settings are under Profile on a phone. */}
      <AppNav
        // The picture goes on behind the bar.
        className={showSettings ? undefined : "bg-none"}
        dark={!showSettings}
        current={showSettings ? "profile" : undefined}
      />
    </div>
  );
}
