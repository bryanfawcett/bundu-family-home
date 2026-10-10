import { siteConfig } from "@/lib/data/site";

/**
 * Builds the mukoko weather iframe URL for a signage location.
 *
 * Targets `/embed/widget` (the documented iframe endpoint on weather.mukoko.com)
 * and passes coordinates, since the signage location carries no weather slug.
 */
export type WeatherEmbedType = "current" | "today" | "5day" | "7day";

export function buildWeatherEmbedUrl(
  location: {
    lat: number;
    lon: number;
  },
  type: WeatherEmbedType = "current",
): string {
  const params = new URLSearchParams({
    type,
    theme: "dark",
    lat: String(location.lat),
    lon: String(location.lon),
  });
  return `${siteConfig.links.weatherEmbed}?${params.toString()}`;
}
