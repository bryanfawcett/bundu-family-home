import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import {
  devicesDb,
  findBySelector,
  type CouchDevice,
} from '@/lib/db/couchdb';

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

    const db = await devicesDb();
    const devices = await findBySelector<CouchDevice>(db, {
      userId: user._id,
      isPaired: true,
    });

    // Sort by lastSeenAt descending
    devices.sort((a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime());

    return NextResponse.json({
      devices: devices.map((d) => ({
        id: d._id,
        name: d.name,
        type: d.type,
        lastSeenAt: d.lastSeenAt,
        createdAt: d.createdAt,
        isOnline: Date.now() - new Date(d.lastSeenAt).getTime() < 5 * 60 * 1000,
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

    const db = await devicesDb();

    try {
      const device = await db.get(deviceId);
      if (device.userId !== user._id) {
        return NextResponse.json(
          { error: 'Device not found' },
          { status: 404 }
        );
      }
      await db.destroy(device._id!, device._rev!);
    } catch {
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

    const db = await devicesDb();

    try {
      const device = await db.get(deviceId);
      if (device.userId !== user._id) {
        return NextResponse.json(
          { error: 'Device not found' },
          { status: 404 }
        );
      }

      device.name = name;
      device.updatedAt = new Date().toISOString();
      await db.insert(device);

      return NextResponse.json({
        device: {
          id: device._id,
          name: device.name,
          type: device.type,
        },
      });
    } catch {
      return NextResponse.json(
        { error: 'Device not found' },
        { status: 404 }
      );
    }
  } catch (error) {
    console.error('Update device error:', error);
    return NextResponse.json(
      { error: 'Failed to update device' },
      { status: 500 }
    );
  }
}
