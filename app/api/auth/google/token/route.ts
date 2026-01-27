import { NextResponse } from 'next/server';
import { isAuthenticated, revokeToken } from '@/lib/api/google-auth';

export async function GET() {
  try {
    const status = await isAuthenticated();
    return NextResponse.json(status);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to check auth status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await revokeToken();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to revoke token';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
