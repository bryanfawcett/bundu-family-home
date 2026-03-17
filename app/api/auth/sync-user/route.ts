import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { validateSession } from '@/lib/auth/stytch-server';
import { upsertUser } from '@/lib/db/supabase';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('stytch_session')?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { error: 'No session token' },
        { status: 401 }
      );
    }

    const authUser = await validateSession(sessionToken);
    if (!authUser) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      );
    }

    const user = await upsertUser(authUser.userId, {
      email: authUser.email,
      name: authUser.name,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        subscriptionTier: user.subscription_tier,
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
