"use client";

import { MapPin } from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { siteConfig } from "@/lib/data/site";

export function WeatherWidget() {
  const weatherLocation = useSignageStore((s) => s.weatherLocation);

  if (!weatherLocation) {
    return (
      <div className="rounded-xl bg-black/50 p-6 backdrop-blur-md drop-shadow-lg">
        <div className="flex items-center gap-4 text-white/60">
          <MapPin className="h-8 w-8" />
          <div>
            <div className="text-2xl font-medium text-white/80">
              Location not set
            </div>
            <div className="text-xl">Press S to open settings</div>
          </div>
        </div>
      </div>
    );
  }

  // Use location name slug for the embed URL
  const locationSlug = weatherLocation.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const embedUrl = `${siteConfig.links.weatherEmbed}/${locationSlug}?type=current&theme=dark`;

  return (
    <div className="overflow-hidden rounded-xl">
      <iframe
        src={embedUrl}
        title={`${weatherLocation.name} Weather`}
        className="h-[280px] w-full border-0"
        loading="lazy"
      />
    </div>
  );
}
