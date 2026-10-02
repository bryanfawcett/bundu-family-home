import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");

    if (!lat || !lon) {
      return NextResponse.json(
        { error: "lat and lon parameters are required" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=10`,
      {
        headers: {
          "User-Agent": "BunduFamilySignage/1.0",
        },
        next: { revalidate: 86400 }, // Cache for 24 hours
      },
    );

    if (!response.ok) {
      throw new Error(`Nominatim API error: ${response.status}`);
    }

    const data = await response.json();

    return NextResponse.json({
      name: data.display_name || "Unknown location",
      city:
        data.address?.city || data.address?.town || data.address?.village || "",
      country: data.address?.country || "",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to reverse geocode";
    console.error("Reverse geocode error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
