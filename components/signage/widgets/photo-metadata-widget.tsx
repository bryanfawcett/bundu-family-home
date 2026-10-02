"use client";

import { Camera, MapPin } from "lucide-react";
import { format, parseISO } from "date-fns";
import type { SignagePhoto } from "@/lib/types/signage";

interface PhotoMetadataWidgetProps {
  photo: SignagePhoto | null;
}

export function PhotoMetadataWidget({ photo }: PhotoMetadataWidgetProps) {
  if (!photo) return null;

  const hasCamera = photo.cameraModel || photo.cameraMake;
  const hasTechnical =
    photo.focalLength || photo.aperture || photo.isoEquivalent;

  let dateStr = "";
  try {
    if (photo.creationTime) {
      dateStr = format(parseISO(photo.creationTime), "MMMM d, yyyy");
    }
  } catch {
    // Invalid date
  }

  const technicalParts: string[] = [];
  if (photo.focalLength) technicalParts.push(`${photo.focalLength}mm`);
  if (photo.aperture) technicalParts.push(`f/${photo.aperture}`);
  if (photo.isoEquivalent) technicalParts.push(`ISO ${photo.isoEquivalent}`);

  return (
    <div className="rounded-xl bg-black/30 p-3 backdrop-blur-md drop-shadow-lg text-right">
      {dateStr && <div className="text-sm text-white/70">{dateStr}</div>}
      {hasCamera && (
        <div className="mt-1 flex items-center justify-end gap-1 text-xs text-white/50">
          <Camera className="h-3 w-3" />
          {photo.cameraModel || photo.cameraMake}
        </div>
      )}
      {hasTechnical && (
        <div className="mt-0.5 text-xs text-white/40">
          {technicalParts.join(" · ")}
        </div>
      )}
    </div>
  );
}
