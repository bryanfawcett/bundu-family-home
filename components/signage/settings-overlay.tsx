"use client";

import { useState } from "react";
import { X, LogOut, Maximize, Monitor, MapPin } from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { Button } from "@/components/ui/button";

const WIDGET_LABELS: Record<string, string> = {
  weather: "Weather",
  stocks: "Stocks",
  clock: "Clock",
  rates: "Exchange Rates",
  news: "News Headlines",
};

interface SettingsOverlayProps {
  onClose: () => void;
}

export function SettingsOverlay({ onClose }: SettingsOverlayProps) {
  const store = useSignageStore();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  const [locationInput, setLocationInput] = useState(
    store.weatherLocation?.name || "",
  );

  const handleSetLocation = async () => {
    if (!locationInput.trim()) {
      store.setWeatherLocation(null);
      return;
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationInput)}&format=json&limit=1`,
      );
      const results = await res.json();
      if (results.length > 0) {
        store.setWeatherLocation({
          lat: parseFloat(results[0].lat),
          lon: parseFloat(results[0].lon),
          name: results[0].display_name.split(",")[0],
          // Manual choices are sticky: the display never re-detects over them.
          source: "manual",
        });
      }
    } catch {
      // Location lookup failed silently
    }
  };

  const handleSignOut = async () => {
    const response = await fetch("/api/auth/sign-out", { method: "POST" });
    if (response.ok) window.location.replace("/sign-in");
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-10 h-full w-80 overflow-y-auto bg-slate-900/95 p-6 backdrop-blur-xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Settings</h2>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-6">
          {/* Clock Format */}
          <div>
            <label className="mb-2 block text-sm text-white/70">
              Clock format
            </label>
            <div className="flex gap-2">
              {(["12h", "24h"] as const).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => store.setClockFormat(fmt)}
                  className={`rounded-lg px-4 py-2 text-sm ${
                    store.clockFormat === fmt
                      ? "bg-purple-600 text-white"
                      : "bg-white/10 text-white/50 hover:bg-white/20"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Widget Visibility */}
          <div>
            <label className="mb-2 block text-sm text-white/70">Widgets</label>
            <div className="flex flex-col gap-2">
              {(
                Object.keys(store.widgetVisibility) as Array<
                  keyof typeof store.widgetVisibility
                >
              ).map((widget) => (
                <label
                  key={widget}
                  className="flex items-center gap-3 text-sm text-white/80"
                >
                  <input
                    type="checkbox"
                    checked={store.widgetVisibility[widget]}
                    onChange={() => store.toggleWidget(widget)}
                    className="rounded accent-purple-500"
                  />
                  {WIDGET_LABELS[widget] ||
                    widget.charAt(0).toUpperCase() + widget.slice(1)}
                </label>
              ))}
            </div>
          </div>

          {/* Weather Location */}
          <div>
            <label className="mb-2 block text-sm text-white/70">
              <MapPin className="mr-1 inline h-3 w-3" />
              Weather location
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSetLocation()}
                placeholder="Enter city name..."
                className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:bg-white/15"
              />
              <Button variant="outline" size="sm" onClick={handleSetLocation}>
                Set
              </Button>
            </div>
            {store.weatherLocation && (
              <div className="mt-1 text-xs text-white/40">
                Current: {store.weatherLocation.name}
              </div>
            )}
          </div>

          {/* Fullscreen */}
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={toggleFullscreen}
          >
            <Maximize className="h-4 w-4" />
            {isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          </Button>

          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            Sign out of this family
          </Button>

          {/* Keyboard shortcuts */}
          <div className="border-t border-white/10 pt-4">
            <div className="text-xs text-white/30">
              <div className="mb-1">Keyboard shortcuts:</div>
              <div>
                <kbd className="rounded bg-white/10 px-1 font-mono">F</kbd>{" "}
                Fullscreen
              </div>
              <div>
                <kbd className="rounded bg-white/10 px-1 font-mono">S</kbd>{" "}
                Settings
              </div>
              <div>
                <kbd className="rounded bg-white/10 px-1 font-mono">Esc</kbd>{" "}
                Close
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
