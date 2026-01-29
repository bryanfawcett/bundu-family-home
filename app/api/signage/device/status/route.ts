import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Device from '@/lib/db/models/Device';
import SignageSettings from '@/lib/db/models/SignageSettings';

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

    await connectDB();

    const device = await Device.findById(deviceId);

    if (!device) {
      return NextResponse.json(
        { error: 'Device not found' },
        { status: 404 }
      );
    }

    // Update last seen
    device.lastSeenAt = new Date();
    await device.save();

    // If not paired, check if code expired and regenerate if needed
    if (!device.isPaired) {
      let deviceCode = device.deviceCode;
      let expiresAt = device.pairingExpiresAt;

      if (device.pairingExpiresAt < new Date()) {
        deviceCode = await device.regenerateCode();
        expiresAt = device.pairingExpiresAt;
      }

      return NextResponse.json({
        isPaired: false,
        deviceCode,
        expiresAt: expiresAt.toISOString(),
      });
    }

    // Device is paired - get user's settings
    const settings = await SignageSettings.findOne({ userId: device.userId });

    return NextResponse.json({
      isPaired: true,
      deviceName: device.name,
      userId: device.userId?.toString(),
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
