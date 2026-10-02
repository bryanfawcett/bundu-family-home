import { NextResponse } from "next/server";
import { getAuthUrl } from "@/lib/api/google-auth";
import { getCurrentUser } from "@/lib/auth/get-user";

export async function GET() {
  try {
    // Get current user if authenticated (multi-tenant mode)
    const user = await getCurrentUser();
    const userId = user?._id?.toString();

    const url = getAuthUrl(userId);
    return NextResponse.redirect(url);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to generate auth URL";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
