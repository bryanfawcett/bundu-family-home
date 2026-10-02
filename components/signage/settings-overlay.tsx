"use client";

import { useState } from "react";
import {
  X,
  LogOut,
  Maximize,
  Monitor,
  MapPin,
  ExternalLink,
  Tv,
  Tablet,
  Smartphone,
  Trash2,
  Pencil,
  Check,
  Circle,
} from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { useCalendarList, useUserDevices } from "@/lib/hooks/use-signage-data";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

const WIDGET_LABELS: Record<string, string> = {
  weather: "Weather",
  stocks: "Stocks",
  calendar: "Calendar",
  tasks: "Tasks",
  photoMeta: "Photo Metadata",
  clock: "Clock",
  portfolio: "Portfolio",
  rates: "Exchange Rates",
  news: "News Headlines",
};

interface SettingsOverlayProps {
  onClose: () => void;
  isAuthenticated: boolean;
}

export function SettingsOverlay({
  onClose,
  isAuthenticated,
}: SettingsOverlayProps) {
  const store = useSignageStore();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  const { data: calendarListData } = useCalendarList(isAuthenticated);
  const { data: devicesData, refetch: refetchDevices } = useUserDevices();
  const queryClient = useQueryClient();
  const [locationInput, setLocationInput] = useState(
    store.weatherLocation?.name || "",
  );
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editingDeviceName, setEditingDeviceName] = useState("");

  const handleDisconnect = async () => {
    await fetch("/api/auth/google/token", { method: "DELETE" });
    window.location.reload();
  };

  const handleDeleteDevice = async (deviceId: string) => {
    try {
      const res = await fetch(`/api/user/devices?id=${deviceId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["user", "devices"] });
        refetchDevices();
      }
    } catch {
      // Delete failed silently
    }
  };

  const handleRenameDevice = async (deviceId: string) => {
    if (!editingDeviceName.trim()) {
      setEditingDeviceId(null);
      return;
    }
    try {
      const res = await fetch(`/api/user/devices?id=${deviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editingDeviceName }),
      });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["user", "devices"] });
        refetchDevices();
      }
    } catch {
      // Rename failed silently
    } finally {
      setEditingDeviceId(null);
    }
  };

  const getDeviceIcon = (type: string) => {
    switch (type) {
      case "tv":
        return Tv;
      case "tablet":
        return Tablet;
      default:
        return Smartphone;
    }
  };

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
        });
      }
    } catch {
      // Location lookup failed silently
    }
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
          {/* Photo Interval */}
          <div>
            <label className="mb-2 block text-sm text-white/70">
              Photo interval: {store.photoIntervalMs / 1000}s
            </label>
            <input
              type="range"
              min={5000}
              max={60000}
              step={5000}
              value={store.photoIntervalMs}
              onChange={(e) => store.setPhotoInterval(Number(e.target.value))}
              className="w-full accent-purple-500"
            />
          </div>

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

          {/* Temperature Unit */}
          <div>
            <label className="mb-2 block text-sm text-white/70">
              Temperature
            </label>
            <div className="flex gap-2">
              {(["metric", "imperial"] as const).map((unit) => (
                <button
                  key={unit}
                  onClick={() => store.setTemperatureUnit(unit)}
                  className={`rounded-lg px-4 py-2 text-sm ${
                    store.temperatureUnit === unit
                      ? "bg-purple-600 text-white"
                      : "bg-white/10 text-white/50 hover:bg-white/20"
                  }`}
                >
                  {unit === "metric" ? "°C" : "°F"}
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

          {/* Calendar Selection (requires auth) */}
          {isAuthenticated &&
            calendarListData?.calendars &&
            calendarListData.calendars.length > 0 && (
              <div>
                <label className="mb-2 block text-sm text-white/70">
                  Calendar
                </label>
                <select
                  value={store.selectedCalendarId || "primary"}
                  onChange={(e) =>
                    store.setSelectedCalendarId(
                      e.target.value === "primary" ? null : e.target.value,
                    )
                  }
                  className="w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white outline-none focus:bg-white/15"
                >
                  {calendarListData.calendars.map(
                    (cal: {
                      id: string;
                      summary: string;
                      primary: boolean;
                    }) => (
                      <option
                        key={cal.id}
                        value={cal.id}
                        className="bg-slate-900 text-white"
                      >
                        {cal.summary}
                        {cal.primary ? " (Primary)" : ""}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )}

          {/* Device Management */}
          {devicesData?.devices && devicesData.devices.length > 0 && (
            <div>
              <label className="mb-2 block text-sm text-white/70">
                <Tv className="mr-1 inline h-3 w-3" />
                Linked Devices
              </label>
              <div className="flex flex-col gap-2">
                {devicesData.devices.map((device) => {
                  const Icon = getDeviceIcon(device.type);
                  const isEditing = editingDeviceId === device.id;
                  return (
                    <div
                      key={device.id}
                      className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2"
                    >
                      <Icon className="h-4 w-4 text-white/50 shrink-0" />
                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={editingDeviceName}
                              onChange={(e) =>
                                setEditingDeviceName(e.target.value)
                              }
                              onKeyDown={(e) =>
                                e.key === "Enter" &&
                                handleRenameDevice(device.id)
                              }
                              className="flex-1 bg-white/10 rounded px-2 py-0.5 text-sm text-white outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => handleRenameDevice(device.id)}
                              className="text-green-400 hover:text-green-300"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-white truncate">
                              {device.name}
                            </span>
                            <span className="flex items-center gap-1">
                              <Circle
                                className={`h-2 w-2 ${device.isOnline ? "fill-green-400 text-green-400" : "fill-gray-50 text-gray-50"}`}
                              />
                              <span className="text-xs text-white/40">
                                {device.isOnline ? "Online" : "Offline"}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>
                      {!isEditing && (
                        <>
                          <button
                            onClick={() => {
                              setEditingDeviceId(device.id);
                              setEditingDeviceName(device.name);
                            }}
                            className="text-white/40 hover:text-white"
                            title="Rename device"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteDevice(device.id)}
                            className="text-red-400/70 hover:text-red-400"
                            title="Remove device"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-white/30">
                Devices paired with your account
              </p>
            </div>
          )}

          {/* Fullscreen */}
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={toggleFullscreen}
          >
            <Maximize className="h-4 w-4" />
            {isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          </Button>

          {/* Google Account */}
          {isAuthenticated ? (
            <Button
              variant="ghost"
              className="w-full justify-start gap-2 text-red-400 hover:text-red-300 hover:bg-red-500/20"
              onClick={handleDisconnect}
            >
              <LogOut className="h-4 w-4" />
              Disconnect Google Account
            </Button>
          ) : (
            <a href="/api/auth/google">
              <Button variant="outline" className="w-full justify-start gap-2">
                <ExternalLink className="h-4 w-4" />
                Connect Google Account
              </Button>
            </a>
          )}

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
