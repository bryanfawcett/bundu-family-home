"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Tv, RefreshCw } from "lucide-react";

interface DevicePairingProps {
  onPaired: (settings: DeviceSettings) => void;
}

interface DeviceSettings {
  userName: string;
  weatherLocation: { lat: number; lon: number; name: string } | null;
  newsPreferences: { sources: string[]; categories: string[] };
  stockSymbols: string[];
  widgetVisibility: Record<string, boolean>;
  photoIntervalMs: number;
  temperatureUnit: "metric" | "imperial";
  clockFormat: "12h" | "24h";
  selectedCalendarId: string | null;
}

const POLL_INTERVAL = 3000; // Check every 3 seconds

export function DevicePairing({ onPaired }: DevicePairingProps) {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Register device on mount
  useEffect(() => {
    registerDevice();
  }, []);

  // Poll for pairing status
  useEffect(() => {
    if (!deviceId) return;

    const interval = setInterval(checkPairingStatus, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [deviceId]);

  // Check if code is expired and refresh if needed
  useEffect(() => {
    if (!expiresAt) return;

    const checkExpiry = () => {
      if (expiresAt < new Date()) {
        // Code expired, will be regenerated on next poll
        setDeviceCode(null);
      }
    };

    const interval = setInterval(checkExpiry, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const registerDevice = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Check if we have a stored device ID
      const storedDeviceId = localStorage.getItem("bundu-device-id");

      const response = await fetch("/api/signage/device/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: storedDeviceId,
          userAgent: navigator.userAgent,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to register device");
      }

      const data = await response.json();

      // Store device ID
      localStorage.setItem("bundu-device-id", data.deviceId);
      setDeviceId(data.deviceId);

      if (data.isPaired) {
        // Already paired - fetch settings
        await checkPairingStatus();
      } else {
        setDeviceCode(data.deviceCode);
        setExpiresAt(new Date(data.expiresAt));
      }
    } catch (err) {
      console.error("Device registration error:", err);
      setError("Failed to register device. Please refresh the page.");
    } finally {
      setIsLoading(false);
    }
  };

  const checkPairingStatus = async () => {
    if (!deviceId) return;

    try {
      const response = await fetch(
        `/api/signage/device/status?deviceId=${deviceId}`,
      );

      if (!response.ok) {
        throw new Error("Failed to check status");
      }

      const data = await response.json();

      if (data.isPaired) {
        // Device is paired! Pass settings to parent
        onPaired(data.settings || getDefaultSettings());
      } else {
        // Update code if it was regenerated
        setDeviceCode(data.deviceCode);
        setExpiresAt(new Date(data.expiresAt));
      }
    } catch (err) {
      console.error("Status check error:", err);
    }
  };

  const getDefaultSettings = (): DeviceSettings => ({
    userName: "",
    weatherLocation: null,
    newsPreferences: {
      sources: ["bbc-news", "reuters", "the-verge"],
      categories: ["technology", "business", "science"],
    },
    stockSymbols: ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"],
    widgetVisibility: {
      weather: true,
      stocks: true,
      calendar: true,
      tasks: true,
      photoMeta: false,
      clock: true,
      portfolio: true,
      rates: true,
      news: true,
    },
    photoIntervalMs: 20000,
    temperatureUnit: "metric",
    clockFormat: "12h",
    selectedCalendarId: null,
  });

  const getSetupUrl = () => {
    if (typeof window === "undefined") return "";
    const baseUrl = window.location.origin.replace("home.", "");
    return `${baseUrl}/setup/${deviceCode}`;
  };

  const formatTimeRemaining = () => {
    if (!expiresAt) return "";
    const remaining = Math.max(0, expiresAt.getTime() - Date.now());
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
          <p className="text-gray-50">Initializing display...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black">
        <div className="text-center">
          <p className="mb-4 text-red-400">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-white hover:bg-purple-500"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-900">
      <div className="text-center">
        {/* Logo and title */}
        <div className="mb-8">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-purple-500/20">
            <Tv className="h-10 w-10 text-purple-400" />
          </div>
          <h1 className="text-4xl font-bold text-white">Bundu Family</h1>
          <p className="mt-2 text-lg text-gray-50">Digital Signage</p>
        </div>

        {/* QR Code */}
        {deviceCode && (
          <div className="mx-auto inline-block rounded-2xl bg-white p-6 shadow-2xl">
            <QRCodeSVG
              value={getSetupUrl()}
              size={200}
              level="M"
              includeMargin={false}
            />
          </div>
        )}

        {/* Instructions */}
        <div className="mt-8 space-y-4">
          <p className="text-xl text-gray-50">
            Scan the QR code with your phone to set up
          </p>

          {/* Device code display */}
          {deviceCode && (
            <div className="inline-block rounded-xl bg-gray-800/50 px-8 py-4">
              <p className="mb-1 text-sm text-gray-50">Or enter this code</p>
              <p className="font-mono text-4xl font-bold tracking-widest text-white">
                {deviceCode}
              </p>
              <p className="mt-2 text-xs text-gray-50">
                Code expires in {formatTimeRemaining()}
              </p>
            </div>
          )}

          <p className="text-sm text-gray-50">
            Visit home.bundu.family/setup to enter the code manually
          </p>
        </div>
      </div>
    </div>
  );
}
