import { NextResponse } from 'next/server';
import { revokeToken } from '@/lib/api/google-auth';

export async function GET() {
  try {
    await revokeToken();
    return NextResponse.redirect(new URL('/signage', process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3123'));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to sign out';
    console.error('Logout error:', message);
    return NextResponse.redirect(new URL('/signage', process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3123'));
  }
}
