import { NextRequest, NextResponse } from "next/server";
import { getValidToken } from "@/lib/api/google-auth";
import type { SignagePhoto } from "@/lib/types/signage";

export async function GET(request: NextRequest) {
  try {
    const accessToken = await getValidToken();
    const { searchParams } = new URL(request.url);
    const pageToken = searchParams.get("pageToken");
    const albumId = process.env.SIGNAGE_GOOGLE_PHOTOS_ALBUM_ID;

    let response: Response;

    if (albumId) {
      const body: Record<string, string | number> = {
        albumId,
        pageSize: 50,
      };
      if (pageToken) body.pageToken = pageToken;

      response = await fetch(
        "https://photoslibrary.googleapis.com/v1/mediaItems:search",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );
    } else {
      const params = new URLSearchParams({ pageSize: "50" });
      if (pageToken) params.set("pageToken", pageToken);

      response = await fetch(
        `https://photoslibrary.googleapis.com/v1/mediaItems?${params.toString()}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
    }

    if (!response.ok) {
      throw new Error(`Google Photos API error: ${response.status}`);
    }

    const data = await response.json();

    const photos: SignagePhoto[] = (data.mediaItems || [])
      .filter((item: { mimeType?: string }) =>
        item.mimeType?.startsWith("image/"),
      )
      .map(
        (item: {
          id: string;
          baseUrl: string;
          filename: string;
          mimeType: string;
          mediaMetadata?: {
            creationTime?: string;
            photo?: {
              cameraMake?: string;
              cameraModel?: string;
              focalLength?: number;
              apertureFNumber?: number;
              isoEquivalent?: number;
            };
          };
        }) => ({
          id: item.id,
          baseUrl: item.baseUrl,
          filename: item.filename,
          mimeType: item.mimeType,
          creationTime: item.mediaMetadata?.creationTime || "",
          cameraMake: item.mediaMetadata?.photo?.cameraMake,
          cameraModel: item.mediaMetadata?.photo?.cameraModel,
          focalLength: item.mediaMetadata?.photo?.focalLength,
          aperture: item.mediaMetadata?.photo?.apertureFNumber,
          isoEquivalent: item.mediaMetadata?.photo?.isoEquivalent,
        }),
      );

    return NextResponse.json({
      photos,
      nextPageToken: data.nextPageToken || null,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch photos";
    console.error("Photos API error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
