import { siteConfig } from "@/lib/data/site";

/**
 * Builds the mukoko weather iframe URL for a signage location.
 *
 * Targets `/embed/widget` (the documented iframe endpoint on weather.mukoko.com)
 * and passes coordinates, since the signage location carries no weather slug.
 */
export function buildWeatherEmbedUrl(location: {
  lat: number;
  lon: number;
}): string {
  const params = new URLSearchParams({
    type: "current",
    theme: "dark",
    lat: String(location.lat),
    lon: String(location.lon),
  });
  return `${siteConfig.links.weatherEmbed}?${params.toString()}`;
}
