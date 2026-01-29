import { cookies } from 'next/headers';
import { validateSession } from './stytch-server';
import connectDB from '@/lib/db/mongodb';
import User from '@/lib/db/models/User';
import { Types } from 'mongoose';

export interface CurrentUser {
  _id: Types.ObjectId;
  stytchUserId: string;
  email: string;
  name?: string;
  subscriptionTier: 'free' | 'pro' | 'family';
}

/**
 * Get the current authenticated user from the request cookies.
 * Returns null if not authenticated or user not found.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('stytch_session')?.value;

    if (!sessionToken) {
      return null;
    }

    const authUser = await validateSession(sessionToken);
    if (!authUser) {
      return null;
    }

    await connectDB();
    const user = await User.findOne({ stytchUserId: authUser.userId });

    if (!user) {
      return null;
    }

    return {
      _id: user._id as Types.ObjectId,
      stytchUserId: user.stytchUserId,
      email: user.email,
      name: user.name,
      subscriptionTier: user.subscriptionTier,
    };
  } catch (error) {
    console.error('Get current user error:', error);
    return null;
  }
}

/**
 * Get current user or throw unauthorized response.
 * Use in API routes that require authentication.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Unauthorized');
  }
  return user;
}
