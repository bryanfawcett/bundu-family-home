import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import {
  devicesDb,
  signageSettingsDb,
  findOneBySelector,
  upsertBySelector,
  type CouchDevice,
  type CouchSignageSettings,
} from "@/lib/db/couchdb";

/**
 * POST /api/signage/device/pair
 * Called by mobile after scanning QR and completing onboarding
 * Links the device to the authenticated user
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const deviceDb = await devicesDb();
    const body = await request.json();
    const { deviceCode, deviceName, settings } = body;

    if (!deviceCode) {
      return NextResponse.json(
        { error: "Device code is required" },
        { status: 400 },
      );
    }

    // Find the unpaired device by code
    const device = await findOneBySelector<CouchDevice>(deviceDb, {
      deviceCode: deviceCode.toString(),
      isPaired: false,
    });

    if (!device) {
      return NextResponse.json(
        { error: "Invalid or expired device code" },
        { status: 404 },
      );
    }

    // Check if code is expired
    if (new Date(device.pairingExpiresAt) < new Date()) {
      return NextResponse.json(
        { error: "Device code has expired. Please refresh the TV screen." },
        { status: 410 },
      );
    }

    // Link device to user
    const now = new Date().toISOString();
    const updatedDevice = {
      ...device,
      userId: user._id,
      isPaired: true,
      name: deviceName || "My Display",
      lastSeenAt: now,
      updatedAt: now,
    };
    await deviceDb.insert(updatedDevice);

    // Save or update user's signage settings if provided
    if (settings) {
      const settingsDb = await signageSettingsDb();
      await upsertBySelector<CouchSignageSettings>(
        settingsDb,
        { userId: user._id },
        {
          userId: user._id,
          onboardingCompleted: true,
          userName: settings.userName || user.name || "",
          weatherLocation: settings.weatherLocation || null,
          newsPreferences: settings.newsPreferences || {
            sources: [],
            categories: [],
          },
          stockSymbols: settings.stockSymbols || [
            "AAPL",
            "MSFT",
            "GOOG",
            "AMZN",
            "TSLA",
          ],
          widgetVisibility: settings.widgetVisibility || {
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
        },
      );
    }

    return NextResponse.json({
      success: true,
      device: {
        id: device._id,
        name: deviceName || "My Display",
        type: device.type,
      },
    });
  } catch (error) {
    console.error("Device pairing error:", error);
    return NextResponse.json(
      { error: "Failed to pair device" },
      { status: 500 },
    );
  }
}
