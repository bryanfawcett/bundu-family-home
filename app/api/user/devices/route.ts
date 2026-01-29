import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Device from '@/lib/db/models/Device';
import { getCurrentUser } from '@/lib/auth/get-user';

/**
 * GET /api/user/devices
 * List all devices linked to the current user
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    await connectDB();

    const devices = await Device.find({
      userId: user._id,
      isPaired: true,
    })
      .sort({ lastSeenAt: -1 })
      .lean();

    return NextResponse.json({
      devices: devices.map((d) => ({
        id: d._id.toString(),
        name: d.name,
        type: d.type,
        lastSeenAt: d.lastSeenAt.toISOString(),
        createdAt: d.createdAt.toISOString(),
        isOnline: Date.now() - d.lastSeenAt.getTime() < 5 * 60 * 1000, // Online if seen in last 5 min
      })),
    });
  } catch (error) {
    console.error('List devices error:', error);
    return NextResponse.json(
      { error: 'Failed to list devices' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/devices?id=xxx
 * Remove a device from the user's account
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('id');

    if (!deviceId) {
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 400 }
      );
    }

    await connectDB();

    // Only delete if device belongs to user
    const result = await Device.findOneAndDelete({
      _id: deviceId,
      userId: user._id,
    });

    if (!result) {
      return NextResponse.json(
        { error: 'Device not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete device error:', error);
    return NextResponse.json(
      { error: 'Failed to delete device' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/user/devices?id=xxx
 * Update device name
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('id');

    if (!deviceId) {
      return NextResponse.json(
        { error: 'Device ID is required' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { name } = body;

    if (!name) {
      return NextResponse.json(
        { error: 'Device name is required' },
        { status: 400 }
      );
    }

    await connectDB();

    const device = await Device.findOneAndUpdate(
      { _id: deviceId, userId: user._id },
      { name },
      { new: true }
    );

    if (!device) {
      return NextResponse.json(
        { error: 'Device not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      device: {
        id: device._id.toString(),
        name: device.name,
        type: device.type,
      },
    });
  } catch (error) {
    console.error('Update device error:', error);
    return NextResponse.json(
      { error: 'Failed to update device' },
      { status: 500 }
    );
  }
}
