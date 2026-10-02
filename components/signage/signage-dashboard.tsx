"use client";

import { useEffect, useState, useCallback } from "react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useAuthStatus } from "@/lib/hooks/use-signage-data";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { PhotoSlideshow } from "./photo-slideshow";
import { WidgetOverlay } from "./widget-overlay";
import { SettingsOverlay } from "./settings-overlay";
import { DevicePairing } from "./device-pairing";
import type { SignagePhoto } from "@/lib/types/signage";

// Base resolution the UI is designed for
// Using a higher base to make text larger on all screens
const BASE_WIDTH = 1280;

interface DeviceSettings {
  userName?: string;
  weatherLocation?: { lat: number; lon: number; name: string } | null;
  newsPreferences?: { sources: string[]; categories: string[] };
  stockSymbols?: string[];
  widgetVisibility?: Record<string, boolean>;
  photoIntervalMs?: number;
  temperatureUnit?: "metric" | "imperial";
  clockFormat?: "12h" | "24h";
  selectedCalendarId?: string | null;
  onboardingCompleted?: boolean;
}

export function SignageDashboard() {
  const { data: authStatus } = useAuthStatus();
  const { toggle: toggleFullscreen } = useFullscreen();
  const {
    onboardingCompleted,
    setUserName,
    setWeatherLocation,
    setNewsPreferences,
    setStockSymbols,
    setPhotoInterval,
    setTemperatureUnit,
    setClockFormat,
    setSelectedCalendarId,
    completeOnboarding,
  } = useSignageStore();
  useWakeLock();

  const [showSettings, setShowSettings] = useState(false);
  // Initialize isPaired from onboardingCompleted to avoid synchronous setState in effect
  const [isPaired, setIsPaired] = useState<boolean | null>(
    onboardingCompleted ? true : null,
  );
  const [cursorHidden, setCursorHidden] = useState(false);
  const [currentPhoto, setCurrentPhoto] = useState<SignagePhoto | null>(null);
  const [scale, setScale] = useState(1);

  const handleDevicePaired = useCallback(
    (settings: DeviceSettings) => {
      // Sync settings from server to local store
      if (settings.userName) setUserName(settings.userName);
      if (settings.weatherLocation)
        setWeatherLocation(settings.weatherLocation);
      if (settings.newsPreferences)
        setNewsPreferences(settings.newsPreferences);
      if (settings.stockSymbols) setStockSymbols(settings.stockSymbols);
      if (settings.photoIntervalMs) setPhotoInterval(settings.photoIntervalMs);
      if (settings.temperatureUnit)
        setTemperatureUnit(settings.temperatureUnit);
      if (settings.clockFormat) setClockFormat(settings.clockFormat);
      if (settings.selectedCalendarId !== undefined)
        setSelectedCalendarId(settings.selectedCalendarId);

      completeOnboarding();
      setIsPaired(true);
    },
    [
      setUserName,
      setWeatherLocation,
      setNewsPreferences,
      setStockSymbols,
      setPhotoInterval,
      setTemperatureUnit,
      setClockFormat,
      setSelectedCalendarId,
      completeOnboarding,
    ],
  );

  // Check if device is already paired (only when not already determined from onboardingCompleted)
  useEffect(() => {
    if (onboardingCompleted) {
      // Already handled by initial state
      return;
    }

    const checkPairing = async () => {
      const deviceId = localStorage.getItem("bundu-device-id");

      if (deviceId) {
        // Has device ID - check with server
        try {
          const response = await fetch(
            `/api/signage/device/status?deviceId=${deviceId}`,
          );
          if (response.ok) {
            const data = await response.json();
            if (data.isPaired && data.settings?.onboardingCompleted) {
              handleDevicePaired(data.settings);
            } else if (data.isPaired) {
              // Paired but no settings - still show as paired
              setIsPaired(true);
            } else {
              setIsPaired(false);
            }
          } else {
            setIsPaired(false);
          }
        } catch {
          // If server check fails, use local state
          setIsPaired(onboardingCompleted);
        }
      } else {
        // No device ID - needs pairing
        setIsPaired(false);
      }
    };

    checkPairing();
  }, [onboardingCompleted, handleDevicePaired]);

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

  // Hide cursor after inactivity (only when paired)
  useEffect(() => {
    if (!isPaired) return;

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
  }, [isPaired]);

  // Auto-detect location from IP if not already set
  useEffect(() => {
    if (isPaired !== true) return;

    // Check if location is already set
    const weatherLocation = useSignageStore.getState().weatherLocation;
    if (weatherLocation) return;

    // Auto-detect location from IP
    const detectLocation = async () => {
      try {
        const response = await fetch("/api/signage/location");
        if (response.ok) {
          const location = await response.json();
          if (location?.lat && location?.lon && location?.name) {
            setWeatherLocation(location);
          }
        }
      } catch (error) {
        console.error("Failed to auto-detect location:", error);
      }
    };

    detectLocation();
  }, [isPaired, setWeatherLocation]);

  // Auto-refresh the page every 30 minutes to keep data fresh and clear Cloudflare cache
  useEffect(() => {
    if (!isPaired) return;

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
  }, [isPaired]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isPaired) return;

      if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "s" || e.key === "S") {
        setShowSettings((prev) => !prev);
      } else if (e.key === "Escape") {
        setShowSettings(false);
      }
    },
    [toggleFullscreen, isPaired],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const isAuthenticated = authStatus?.authenticated ?? false;

  // Still loading
  if (isPaired === null) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
      </div>
    );
  }

  // Show device pairing screen if not paired
  if (!isPaired) {
    return <DevicePairing onPaired={handleDevicePaired} />;
  }

  // Main signage display
  return (
    <div
      className={`relative h-full w-full ${cursorHidden ? "cursor-none" : ""}`}
      style={{
        // @ts-expect-error CSS custom property
        "--signage-scale": scale,
      }}
    >
      <PhotoSlideshow
        onPhotoChange={setCurrentPhoto}
        isAuthenticated={isAuthenticated}
      />

      {/* Scale the widget overlay for high-res displays */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `scale(${scale})`,
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
        }}
      >
        <WidgetOverlay
          currentPhoto={currentPhoto}
          isAuthenticated={isAuthenticated}
          authStatus={authStatus}
        />
      </div>

      {/* Settings overlay */}
      {showSettings && (
        <SettingsOverlay
          onClose={() => setShowSettings(false)}
          isAuthenticated={isAuthenticated}
        />
      )}
    </div>
  );
}
