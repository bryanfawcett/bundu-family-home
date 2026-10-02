import { NextResponse } from "next/server";

/**
 * Cache busting endpoint for Cloudflare
 * Called during signage auto-refresh to clear cached content
 */
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    // Cloudflare cache control headers
    const headers = new Headers();
    headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    headers.set("Pragma", "no-cache");
    headers.set("Expires", "0");
    headers.set("CF-Cache-Status", "BYPASS");
    headers.set("CF-Cache-Tag", "signage-auto-refresh");

    return NextResponse.json(
      { status: "cache busted", timestamp: new Date().toISOString() },
      { headers, status: 200 },
    );
  } catch (error) {
    console.error("Cache bust error:", error);
    return NextResponse.json(
      { error: "Failed to bust cache" },
      { status: 500 },
    );
  }
}
