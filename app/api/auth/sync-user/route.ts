import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validateSession } from '@/lib/auth/stytch-server';
import connectDB from '@/lib/db/mongodb';
import User from '@/lib/db/models/User';

export async function POST(request: NextRequest) {
  try {
    // Get session token from cookies
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('stytch_session')?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { error: 'No session token' },
        { status: 401 }
      );
    }

    // Validate session
    const authUser = await validateSession(sessionToken);
    if (!authUser) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      );
    }

    // Connect to database
    await connectDB();

    // Upsert user
    const user = await User.findOneAndUpdate(
      { stytchUserId: authUser.userId },
      {
        stytchUserId: authUser.userId,
        email: authUser.email,
        name: authUser.name,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        subscriptionTier: user.subscriptionTier,
      },
    });
  } catch (error) {
    console.error('User sync error:', error);
    return NextResponse.json(
      { error: 'Failed to sync user' },
      { status: 500 }
    );
  }
}
