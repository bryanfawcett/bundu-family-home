"use client";

import { MapPin } from "lucide-react";
import { useSignageStore } from "@/lib/stores/signage-store";
import { buildWeatherEmbedUrl } from "@/lib/weather-embed";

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

  // Coordinates, not a name slug: the weather embed resolves by lat/lon, and
  // the stored name is free text that does not map to a weather slug.
  // The 5-day layout fills the column under the clock height instead of a
  // compact card floating in empty space.
  const embedUrl = buildWeatherEmbedUrl(weatherLocation, "5day");

  return (
    <div className="overflow-hidden rounded-xl">
      <iframe
        src={embedUrl}
        title={`${weatherLocation.name} Weather`}
        // The embed's 5-day card is ~314px tall at this column width (wrapped
        // condition names add a line), so give it room without a scrollbar.
        className="h-[340px] w-full border-0"
        loading="lazy"
      />
    </div>
  );
}
