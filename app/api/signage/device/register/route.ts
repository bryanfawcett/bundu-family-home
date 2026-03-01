import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Device, { type IDeviceModel } from '@/lib/db/models/Device';

/**
 * POST /api/signage/device/register
 * Called by the TV/display to register and get a pairing code
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json().catch(() => ({}));
    const { deviceId, userAgent } = body;

    // Get IP address
    const forwarded = request.headers.get('x-forwarded-for');
    const ipAddress = forwarded ? forwarded.split(',')[0] : request.headers.get('x-real-ip') || 'unknown';

    let device;

    if (deviceId) {
      // Check if device already exists
      device = await Device.findById(deviceId);

      if (device) {
        // If already paired, return the device info
        if (device.isPaired) {
          device.lastSeenAt = new Date();
          await device.save();

          return NextResponse.json({
            deviceId: device._id.toString(),
            deviceCode: device.deviceCode,
            isPaired: true,
            userId: device.userId?.toString(),
            name: device.name,
          });
        }

        // If code expired, regenerate
        if (device.pairingExpiresAt < new Date()) {
          await device.regenerateCode();
        }

        device.lastSeenAt = new Date();
        device.userAgent = userAgent;
        device.ipAddress = ipAddress;
        await device.save();

        return NextResponse.json({
          deviceId: device._id.toString(),
          deviceCode: device.deviceCode,
          isPaired: false,
          expiresAt: device.pairingExpiresAt.toISOString(),
        });
      }
    }

    // Create new device
    const newCode = await (Device as IDeviceModel).generateUniqueCode();

    device = await Device.create({
      deviceCode: newCode,
      userAgent,
      ipAddress,
      lastSeenAt: new Date(),
    });

    return NextResponse.json({
      deviceId: device._id.toString(),
      deviceCode: device.deviceCode,
      isPaired: false,
      expiresAt: device.pairingExpiresAt.toISOString(),
    });
  } catch (error) {
    console.error('Device registration error:', error);
    return NextResponse.json(
      { error: 'Failed to register device' },
      { status: 500 }
    );
  }
}
