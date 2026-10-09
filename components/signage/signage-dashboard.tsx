"use client";

import { useEffect, useState, useCallback } from "react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { WidgetOverlay } from "./widget-overlay";
import { SettingsOverlay } from "./settings-overlay";
import { shouldRedetect, shouldReplaceLocation } from "@/lib/signage/location";
import { detectSignageLocation } from "@/lib/signage/detect-location";

// Base resolution the UI is designed for
// Using a higher base to make text larger on all screens
const BASE_WIDTH = 1280;

export function SignageDashboard() {
  const { toggle: toggleFullscreen } = useFullscreen();
  const setWeatherLocation = useSignageStore((s) => s.setWeatherLocation);
  useWakeLock();

  const [showSettings, setShowSettings] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [scale, setScale] = useState(1);

  // Calculate scale based on screen width
  useEffect(() => {
    const updateScale = () => {
      const width = window.innerWidth;
      const newScale = Math.max(1, width / BASE_WIDTH);
      setScale(newScale);
    };

    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  // Hide cursor after inactivity
  useEffect(() => {
    let timer: NodeJS.Timeout;

    const resetCursor = () => {
      setCursorHidden(false);
      clearTimeout(timer);
      timer = setTimeout(
        () => setCursorHidden(true),
        SIGNAGE_CONFIG.CURSOR_HIDE_MS,
      );
    };

    resetCursor();
    window.addEventListener("mousemove", resetCursor);
    window.addEventListener("mousedown", resetCursor);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("mousemove", resetCursor);
      window.removeEventListener("mousedown", resetCursor);
    };
  }, []);

  // Detect the location (browser geolocation, then IP) unless a manual choice
  // is saved. Fallback locations are never persisted, so they retry here.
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

  // Auto-refresh the page every 30 minutes to keep data fresh and clear Cloudflare cache
  useEffect(() => {
    const refreshInterval = setInterval(
      async () => {
        try {
          // Call cache-bust endpoint to clear Cloudflare cache
          await fetch("/api/signage/cache-bust", {
            method: "POST",
            headers: {
              "Cache-Control": "no-cache, no-store, must-revalidate",
            },
          });
        } catch (error) {
          console.error("Cache bust failed:", error);
        }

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

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "s" || e.key === "S") {
        setShowSettings((prev) => !prev);
      } else if (e.key === "Escape") {
        setShowSettings(false);
      }
    },
    [toggleFullscreen],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Main signage display
  return (
    <div
      className={`relative h-full w-full ${cursorHidden ? "cursor-none" : ""}`}
      style={{
        // @ts-expect-error CSS custom property
        "--signage-scale": scale,
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900" />

      {/* Scale the widget overlay for high-res displays */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `scale(${scale})`,
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
        }}
      >
        <WidgetOverlay />
      </div>

      {/* Settings overlay */}
      {showSettings && (
        <SettingsOverlay onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}
