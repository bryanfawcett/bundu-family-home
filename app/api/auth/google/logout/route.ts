import { NextRequest, NextResponse } from 'next/server';
import { revokeToken } from '@/lib/api/google-auth';

export async function GET(request: NextRequest) {
  const baseUrl = new URL(request.url).origin;

  try {
    await revokeToken();
    return NextResponse.redirect(`${baseUrl}/signage`);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to sign out';
    console.error('Logout error:', message);
    return NextResponse.redirect(`${baseUrl}/signage`);
  }
}
