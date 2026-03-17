import { NextRequest, NextResponse } from 'next/server';
import {
  devicesDb,
  signageSettingsDb,
  findOneBySelector,
  generateUniqueDeviceCode,
  type CouchSignageSettings,
} from '@/lib/db/couchdb';

/**
 * GET /api/signage/device/status?deviceId=xxx
 * Called by the TV to check pairing status and get settings
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('deviceId');

    if (!deviceId) {
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 400 }
      );
    }

    const db = await devicesDb();

    let device;
    try {
      device = await db.get(deviceId);
    } catch {
      return NextResponse.json(
        { error: 'Device not found' },
        { status: 404 }
      );
    }

    // Update last seen
    const now = new Date().toISOString();
    device.lastSeenAt = now;
    device.updatedAt = now;

    // If not paired, check if code expired and regenerate if needed
    if (!device.isPaired) {
      let deviceCode = device.deviceCode;
      let expiresAt = device.pairingExpiresAt;

      if (new Date(device.pairingExpiresAt) < new Date()) {
        deviceCode = await generateUniqueDeviceCode();
        expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        device.deviceCode = deviceCode;
        device.pairingExpiresAt = expiresAt;
      }

      await db.insert(device);

      return NextResponse.json({
        isPaired: false,
        deviceCode,
        expiresAt,
      });
    }

    await db.insert(device);

    // Device is paired - get user's settings
    const settingsDb = await signageSettingsDb();
    const settings = await findOneBySelector<CouchSignageSettings>(settingsDb, {
      userId: device.userId,
    });

    return NextResponse.json({
      isPaired: true,
      deviceName: device.name,
      userId: device.userId,
      settings: settings
        ? {
            onboardingCompleted: settings.onboardingCompleted,
            userName: settings.userName,
            photoIntervalMs: settings.photoIntervalMs,
            temperatureUnit: settings.temperatureUnit,
            clockFormat: settings.clockFormat,
            widgetVisibility: settings.widgetVisibility,
            weatherLocation: settings.weatherLocation,
            stockSymbols: settings.stockSymbols,
            newsPreferences: settings.newsPreferences,
            selectedCalendarId: settings.selectedCalendarId,
          }
        : null,
    });
  } catch (error) {
    console.error('Device status error:', error);
    return NextResponse.json(
      { error: 'Failed to get device status' },
      { status: 500 }
    );
  }
}
