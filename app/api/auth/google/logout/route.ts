import { NextRequest, NextResponse } from "next/server";
import { revokeToken } from "@/lib/api/google-auth";
import { getCurrentUser } from "@/lib/auth/get-user";

export async function GET(request: NextRequest) {
  const baseUrl = new URL(request.url).origin;

  try {
    // Get current user if authenticated (multi-tenant mode)
    const user = await getCurrentUser();
    const userId = user?._id?.toString();

    await revokeToken(userId);
    return NextResponse.redirect(`${baseUrl}/signage`);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to sign out";
    console.error("Logout error:", message);
    return NextResponse.redirect(`${baseUrl}/signage`);
  }
}
