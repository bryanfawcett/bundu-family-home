import { NextResponse } from "next/server";
import type { SignagePhoto } from "@/lib/types/signage";

interface UnsplashPhoto {
  id: string;
  created_at: string;
  urls: {
    regular: string;
    full: string;
  };
  user: {
    name: string;
  };
  description?: string;
  alt_description?: string;
}

export async function GET() {
  try {
    const accessKey = process.env.UNSPLASH_ACCESS_KEY;
    if (!accessKey) {
      return NextResponse.json(
        { error: "UNSPLASH_ACCESS_KEY not configured" },
        { status: 500 },
      );
    }

    const response = await fetch(
      `https://api.unsplash.com/photos/random?query=african+landscape+safari+wildlife&count=30&orientation=landscape`,
      {
        headers: {
          Authorization: `Client-ID ${accessKey}`,
        },
        next: { revalidate: 3600 },
      },
    );

    if (!response.ok) {
      throw new Error(`Unsplash API error: ${response.status}`);
    }

    const data: UnsplashPhoto[] = await response.json();

    const photos: SignagePhoto[] = data.map((photo) => ({
      id: photo.id,
      baseUrl: photo.urls.regular,
      filename: photo.alt_description || photo.description || "unsplash-photo",
      mimeType: "image/jpeg",
      creationTime: photo.created_at,
      source: "unsplash" as const,
    }));

    return NextResponse.json({ photos, nextPageToken: null });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to fetch Unsplash photos";
    console.error("Unsplash photos error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
