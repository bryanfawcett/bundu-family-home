import { NextRequest, NextResponse } from "next/server";
import {
  devicesDb,
  findOneBySelector,
  generateUniqueDeviceCode,
  type CouchDevice,
} from "@/lib/db/couchdb";

/**
 * POST /api/signage/device/register
 * Called by the TV/display to register and get a pairing code
 */
export async function POST(request: NextRequest) {
  try {
    const db = await devicesDb();
    const body = await request.json().catch(() => ({}));
    const { deviceId, userAgent } = body;

    const forwarded = request.headers.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0]
      : request.headers.get("x-real-ip") || "unknown";
    const now = new Date().toISOString();

    if (deviceId) {
      // Check if device already exists
      try {
        const device = await db.get(deviceId);

        if (device.isPaired) {
          const updated = { ...device, lastSeenAt: now };
          await db.insert(updated);

          return NextResponse.json({
            deviceId: device._id,
            deviceCode: device.deviceCode,
            isPaired: true,
            userId: device.userId,
            name: device.name,
          });
        }

        // If code expired, regenerate
        let deviceCode = device.deviceCode;
        let pairingExpiresAt = device.pairingExpiresAt;
        if (new Date(device.pairingExpiresAt) < new Date()) {
          deviceCode = await generateUniqueDeviceCode();
          pairingExpiresAt = new Date(
            Date.now() + 10 * 60 * 1000,
          ).toISOString();
        }

        const updated = {
          ...device,
          deviceCode,
          pairingExpiresAt,
          lastSeenAt: now,
          userAgent,
          ipAddress,
          updatedAt: now,
        };
        await db.insert(updated);

        return NextResponse.json({
          deviceId: device._id,
          deviceCode,
          isPaired: false,
          expiresAt: pairingExpiresAt,
        });
      } catch {
        // Device not found — fall through to create new
      }
    }

    // Create new device
    const newCode = await generateUniqueDeviceCode();
    const pairingExpiresAt = new Date(
      Date.now() + 10 * 60 * 1000,
    ).toISOString();

    const newDevice: CouchDevice = {
      userId: null,
      deviceCode: newCode,
      name: "Unnamed Device",
      type: "tv",
      isPaired: false,
      lastSeenAt: now,
      pairingExpiresAt,
      userAgent,
      ipAddress,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.insert(newDevice);

    return NextResponse.json({
      deviceId: result.id,
      deviceCode: newCode,
      isPaired: false,
      expiresAt: pairingExpiresAt,
    });
  } catch (error) {
    console.error("Device registration error:", error);
    return NextResponse.json(
      { error: "Failed to register device" },
      { status: 500 },
    );
  }
}
