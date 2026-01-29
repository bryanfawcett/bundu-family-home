import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Device from '@/lib/db/models/Device';
import SignageSettings from '@/lib/db/models/SignageSettings';
import { getCurrentUser } from '@/lib/auth/get-user';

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
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { deviceCode, deviceName, settings } = body;

    if (!deviceCode) {
      return NextResponse.json(
        { error: 'Device code is required' },
        { status: 400 }
      );
    }

    // Find the unpaired device by code
    const device = await Device.findOne({
      deviceCode: deviceCode.toString(),
      isPaired: false,
    });

    if (!device) {
      return NextResponse.json(
        { error: 'Invalid or expired device code' },
        { status: 404 }
      );
    }

    // Check if code is expired
    if (device.pairingExpiresAt < new Date()) {
      return NextResponse.json(
        { error: 'Device code has expired. Please refresh the TV screen.' },
        { status: 410 }
      );
    }

    // Link device to user
    device.userId = user._id;
    device.isPaired = true;
    device.name = deviceName || 'My Display';
    device.lastSeenAt = new Date();
    await device.save();

    // Save or update user's signage settings if provided
    if (settings) {
      await SignageSettings.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          onboardingCompleted: true,
          userName: settings.userName || user.name,
          weatherLocation: settings.weatherLocation,
          newsPreferences: settings.newsPreferences,
          stockSymbols: settings.stockSymbols,
          widgetVisibility: settings.widgetVisibility,
        },
        { upsert: true, new: true }
      );
    }

    return NextResponse.json({
      success: true,
      device: {
        id: device._id.toString(),
        name: device.name,
        type: device.type,
      },
    });
  } catch (error) {
    console.error('Device pairing error:', error);
    return NextResponse.json(
      { error: 'Failed to pair device' },
      { status: 500 }
    );
  }
}
