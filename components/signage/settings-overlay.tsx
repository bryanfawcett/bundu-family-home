"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  LogOut,
  Maximize,
  Monitor,
  MapPin,
  Palette,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { familyThemeId } from "@/lib/family-themes/theme";
import { useFamilyThemes } from "@/lib/hooks/use-family-themes";
import { THEMES, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

const WIDGET_LABELS: Record<string, string> = {
  weather: "Weather",
  clock: "Clock",
  news: "News Headlines",
};

const FOCUS =
  "outline-none focus:ring-4 focus:ring-purple-300 focus:ring-offset-2 focus:ring-offset-stone-950";
const PILL = `flex min-h-12 items-center gap-3 rounded-full bg-stone-800 px-5 text-left text-base text-stone-50 hover:bg-stone-700 ${FOCUS}`;
const CHOSEN = "bg-stone-50 font-semibold text-stone-950 hover:bg-stone-200";

function Switch({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      data-remote-row
      className={cn(PILL, "w-full justify-between")}
    >
      {children}
      <span aria-hidden="true" className="font-semibold text-stone-300">
        {checked ? "On" : "Off"}
      </span>
    </button>
  );
}

interface SettingsOverlayProps {
  onClose: () => void;
  /** Makes the panel larger on screens that report more pixels. */
  scale?: number;
}

export function SettingsOverlay({ onClose, scale = 1 }: SettingsOverlayProps) {
  const store = useSignageStore();
  const tvApp = useTvApp();
  const { data: uploaded = [] } = useFamilyThemes();
  const themes: { id: ThemeId; name: string }[] = [
    ...THEMES,
    ...uploaded.map(({ id, theme }) => ({
      id: familyThemeId(id),
      name: theme.name,
    })),
  ];
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  const [locationInput, setLocationInput] = useState(
    store.weatherLocation?.name || "",
  );
  const [locationStatus, setLocationStatus] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useRemoteNavigation(panelRef);

  useEffect(() => closeRef.current?.focus(), []);

  const handleSetLocation = async () => {
    setLocationStatus("");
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
      } else {
        setLocationStatus("No place found with that name.");
      }
    } catch {
      setLocationStatus("Couldn't look that up. Try again.");
    }
  };

  const handleSignOut = async () => {
    const response = await fetch("/api/auth/sign-out", { method: "POST" });
    if (response.ok) window.location.replace("/sign-in");
  };

  // The TV app lets the TV sleep unless the family asks it not to; a browser
  // display has always stayed on.
  const keepScreenOn = store.keepScreenOn ?? !tvApp;
  const screenSaver = store.screenSaver ?? tvApp;

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        style={{ zoom: scale }}
        className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-stone-950 px-12 py-8 text-stone-50"
      >
        <div
          data-remote-row
          className="mb-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <Monitor className="h-6 w-6 text-purple-300" aria-hidden="true" />
            <h2 id="settings-title" className="text-xl font-semibold">
              Settings
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={PILL}
          >
            <X className="h-5 w-5" aria-hidden="true" />
            Close
          </button>
        </div>

        <div className="flex flex-col gap-6">
          {/* Theme */}
          <div role="group" aria-labelledby="theme">
            <div id="theme" className="mb-2 text-base text-stone-300">
              Theme
            </div>
            <div data-remote-row className="flex flex-wrap gap-3">
              {themes.map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={store.theme === id}
                  onClick={() => store.setTheme(id)}
                  className={cn(PILL, store.theme === id && CHOSEN)}
                >
                  {name}
                </button>
              ))}
            </div>
            {/* A TV has no files to choose from, so it only says where to go. */}
            {tvApp ? (
              <p className="mt-3 text-base text-stone-300">
                To add your own, open home.bundu.family/themes on a phone or
                computer.
              </p>
            ) : (
              <a
                href="/themes"
                data-remote-row
                className={cn(PILL, "mt-3 w-full")}
              >
                <Palette className="h-5 w-5" aria-hidden="true" />
                Add your own theme
              </a>
            )}
          </div>

          {/* Clock Format */}
          <div role="group" aria-labelledby="clock-format">
            <div id="clock-format" className="mb-2 text-base text-stone-300">
              Clock format
            </div>
            <div data-remote-row className="flex gap-3">
              {(["12h", "24h"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  aria-pressed={store.clockFormat === fmt}
                  onClick={() => store.setClockFormat(fmt)}
                  className={cn(PILL, store.clockFormat === fmt && CHOSEN)}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Widget Visibility */}
          <div role="group" aria-labelledby="widgets">
            <div id="widgets" className="mb-2 text-base text-stone-300">
              Widgets
            </div>
            <div className="flex flex-col gap-3">
              {(
                Object.keys(store.widgetVisibility) as Array<
                  keyof typeof store.widgetVisibility
                >
              ).map((widget) => (
                <Switch
                  key={widget}
                  checked={store.widgetVisibility[widget]}
                  onChange={() => store.toggleWidget(widget)}
                >
                  {WIDGET_LABELS[widget]}
                </Switch>
              ))}
            </div>
          </div>

          {/* Weather Location */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSetLocation();
            }}
          >
            <label
              htmlFor="weather-location"
              className="mb-2 block text-base text-stone-300"
            >
              <MapPin className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Weather location
            </label>
            <div data-remote-row className="flex gap-3">
              <input
                id="weather-location"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Enter city name..."
                className={`min-h-12 min-w-0 flex-1 rounded-lg bg-stone-800 px-4 text-base text-stone-50 placeholder-stone-300 ${FOCUS}`}
              />
              <button type="submit" className={PILL}>
                Set
              </button>
            </div>
            <div role="status" className="text-base text-stone-50">
              {locationStatus}
            </div>
            {store.weatherLocation && (
              <div className="mt-2 text-base text-stone-300">
                Current: {store.weatherLocation.name}
              </div>
            )}
          </form>

          <div className="flex flex-col gap-3">
            <Switch
              checked={screenSaver}
              onChange={() => store.setScreenSaver(!screenSaver)}
            >
              Screen saver
            </Switch>

            <Switch
              checked={keepScreenOn}
              onChange={() => store.setKeepScreenOn(!keepScreenOn)}
            >
              Keep the screen on
            </Switch>

            {/* The TV app always fills the screen. */}
            {!tvApp && (
              <button
                type="button"
                data-remote-row
                onClick={toggleFullscreen}
                className={cn(PILL, "w-full")}
              >
                <Maximize className="h-5 w-5" aria-hidden="true" />
                {isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
              </button>
            )}

            <a href="/stocks" data-remote-row className={cn(PILL, "w-full")}>
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
              Stocks and exchange rates
            </a>

            <a href="/privacy" data-remote-row className={cn(PILL, "w-full")}>
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              Privacy policy
            </a>

            <button
              type="button"
              data-remote-row
              onClick={handleSignOut}
              className={cn(PILL, "w-full")}
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              Sign out of this family
            </button>
          </div>

          {!tvApp && (
            <div className="border-t border-stone-700 pt-4 text-base text-stone-300">
              <div className="mb-1">Keyboard shortcuts:</div>
              {[
                ["F", "Fullscreen"],
                ["S", "Settings"],
                ["Esc", "Close"],
              ].map(([key, action]) => (
                <div key={key}>
                  <kbd className="rounded bg-stone-800 px-1 font-mono">
                    {key}
                  </kbd>{" "}
                  {action}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
