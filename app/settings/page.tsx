"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/use-auth";
import { User, Tv, Trash2, Edit2, Check, X, RefreshCw } from "lucide-react";
import Link from "next/link";

interface Device {
  id: string;
  name: string;
  type: string;
  lastSeenAt: string;
  createdAt: string;
  isOnline: boolean;
}

export default function SettingsPage() {
  const { user: stytchUser, dbUser, isInitialized } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  useEffect(() => {
    if (isInitialized) {
      loadDevices();
    }
  }, [isInitialized]);

  const loadDevices = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/user/devices");
      if (response.ok) {
        const data = await response.json();
        setDevices(data.devices);
      }
    } catch (error) {
      console.error("Failed to load devices:", error);
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (device: Device) => {
    setEditingId(device.id);
    setEditName(device.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
  };

  const saveEdit = async (deviceId: string) => {
    try {
      const response = await fetch(`/api/user/devices?id=${deviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName }),
      });

      if (response.ok) {
        await loadDevices();
        setEditingId(null);
        setEditName("");
      }
    } catch (error) {
      console.error("Failed to update device:", error);
    }
  };

  const deleteDevice = async (deviceId: string) => {
    if (!confirm("Are you sure you want to remove this device?")) {
      return;
    }

    try {
      const response = await fetch(`/api/user/devices?id=${deviceId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        await loadDevices();
      }
    } catch (error) {
      console.error("Failed to delete device:", error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  if (!isInitialized || !stytchUser) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
          <p className="text-gray-900">Loading...</p>
        </div>
      </div>
    );
  }

  // B2B Member fields
  const userEmail = stytchUser.email_address || "No email";
  const userName = dbUser?.name || stytchUser.name || userEmail.split("@")[0];
  const userId = stytchUser.member_id;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container flex h-16 items-center justify-between">
          <h1 className="text-2xl font-bold">Settings</h1>
          <Link href="/">
            <Button variant="outline">Back to Portfolio</Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-8">
        <div className="mx-auto max-w-4xl space-y-8">
          {/* User Profile Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <User className="h-6 w-6 text-purple-600" />
                <div>
                  <CardTitle>Profile</CardTitle>
                  <CardDescription>Your account information</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-900">
                  Email
                </label>
                <p className="text-lg">{userEmail}</p>
              </div>
              {userName && (
                <div>
                  <label className="text-sm font-medium text-gray-900">
                    Name
                  </label>
                  <p className="text-lg">{userName}</p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-gray-900">
                  User ID
                </label>
                <p className="font-mono text-sm text-gray-900">{userId}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-900">
                  Organization
                </label>
                <p className="text-lg">Bundu Family</p>
              </div>
            </CardContent>
          </Card>

          {/* Connected Devices Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Tv className="h-6 w-6 text-purple-600" />
                  <div>
                    <CardTitle>Connected Signage Devices</CardTitle>
                    <CardDescription>
                      Manage your paired digital signage displays
                    </CardDescription>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadDevices}
                  disabled={loading}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-gray-900">
                  Loading devices...
                </div>
              ) : devices.length === 0 ? (
                <div className="py-8 text-center">
                  <Tv className="mx-auto mb-4 h-12 w-12 text-gray-900" />
                  <p className="mb-2 text-lg font-medium text-gray-900">
                    No devices connected
                  </p>
                  <p className="mb-4 text-sm text-gray-900">
                    Open{" "}
                    <a
                      href="https://home.bundu.family"
                      className="text-purple-600 hover:underline"
                    >
                      home.bundu.family
                    </a>{" "}
                    on your TV, then visit{" "}
                    <Link
                      href="/link"
                      className="text-purple-600 hover:underline"
                    >
                      app.bundu.family/link
                    </Link>{" "}
                    on your phone to pair
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {devices.map((device) => (
                    <div
                      key={device.id}
                      className="flex items-center justify-between rounded-lg border p-4"
                    >
                      <div className="flex-1">
                        {editingId === device.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="rounded border px-3 py-1"
                              autoFocus
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => saveEdit(device.id)}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={cancelEdit}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{device.name}</h3>
                              {device.isOnline ? (
                                <Badge variant="default">Online</Badge>
                              ) : (
                                <Badge variant="secondary">Offline</Badge>
                              )}
                            </div>
                            <p className="text-sm text-gray-900">
                              Last seen: {formatDate(device.lastSeenAt)}
                            </p>
                            <p className="text-xs text-gray-900">
                              Added: {formatDate(device.createdAt)}
                            </p>
                          </div>
                        )}
                      </div>
                      {editingId !== device.id && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => startEdit(device)}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteDevice(device.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pairing Instructions */}
          <Card>
            <CardHeader>
              <CardTitle>How to Pair a New Device</CardTitle>
              <CardDescription>
                Set up digital signage on a new TV or display
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-purple-600">
                  1
                </div>
                <div>
                  <p className="font-medium">Open signage on your TV</p>
                  <p className="text-sm text-gray-900">
                    Navigate to{" "}
                    <a
                      href="https://home.bundu.family"
                      className="text-purple-600 hover:underline"
                    >
                      home.bundu.family
                    </a>{" "}
                    on your TV or display to show the pairing screen
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-purple-600">
                  2
                </div>
                <div>
                  <p className="font-medium">Link the device</p>
                  <p className="text-sm text-gray-900">
                    On your phone, visit{" "}
                    <Link
                      href="/link"
                      className="text-purple-600 hover:underline"
                    >
                      app.bundu.family/link
                    </Link>{" "}
                    to scan the QR code or enter the 6-digit code shown on TV
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-purple-600">
                  3
                </div>
                <div>
                  <p className="font-medium">Complete setup</p>
                  <p className="text-sm text-gray-900">
                    Configure your device preferences and it will appear in your
                    connected devices
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
