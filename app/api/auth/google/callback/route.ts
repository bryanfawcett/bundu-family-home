import { NextRequest, NextResponse } from "next/server";
import { exchangeCode } from "@/lib/api/google-auth";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const state = searchParams.get("state"); // Contains userId for multi-tenant

  const baseUrl = new URL(request.url).origin;

  if (error) {
    return NextResponse.redirect(
      `${baseUrl}/signage?error=${encodeURIComponent(error)}`,
    );
  }

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/signage?error=no_code`);
  }

  try {
    // Pass userId from state if available (multi-tenant mode)
    await exchangeCode(code, state || undefined);
    return NextResponse.redirect(`${baseUrl}/signage`);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "auth_failed";
    console.error("Google OAuth callback error:", message);
    return NextResponse.redirect(`${baseUrl}/signage?error=auth_failed`);
  }
}
