import { NextResponse } from "next/server";
import { isAuthenticated, revokeToken } from "@/lib/api/google-auth";
import { getCurrentUser } from "@/lib/auth/get-user";

export async function GET() {
  try {
    // Get current user if authenticated (multi-tenant mode)
    const user = await getCurrentUser();
    const userId = user?._id?.toString();

    const status = await isAuthenticated(userId);
    return NextResponse.json(status);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to check auth status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    // Get current user if authenticated (multi-tenant mode)
    const user = await getCurrentUser();
    const userId = user?._id?.toString();

    await revokeToken(userId);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to revoke token";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
