import { buildWeatherEmbedUrl } from "@/lib/weather-embed";
import { siteConfig } from "@/lib/data/site";

describe("buildWeatherEmbedUrl", () => {
  it("targets the documented /embed/widget iframe endpoint", () => {
    const url = new URL(buildWeatherEmbedUrl({ lat: -17.83, lon: 31.05 }));
    expect(url.origin + url.pathname).toBe(
      "https://weather.mukoko.com/embed/widget",
    );
    expect(siteConfig.links.weatherEmbed).toBe(
      "https://weather.mukoko.com/embed/widget",
    );
  });

  it("passes coordinates, widget type and dark theme as query params", () => {
    const url = new URL(buildWeatherEmbedUrl({ lat: -17.83, lon: 31.05 }));
    expect(url.searchParams.get("lat")).toBe("-17.83");
    expect(url.searchParams.get("lon")).toBe("31.05");
    expect(url.searchParams.get("type")).toBe("current");
    expect(url.searchParams.get("theme")).toBe("dark");
  });

  it("accepts a forecast layout", () => {
    const url = new URL(
      buildWeatherEmbedUrl({ lat: 1.43, lon: 103.77 }, "5day"),
    );
    expect(url.searchParams.get("type")).toBe("5day");
  });

  it("never uses the dead /embed/iframe/<slug> path", () => {
    expect(buildWeatherEmbedUrl({ lat: 0, lon: 0 })).not.toContain(
      "/embed/iframe",
    );
  });
});
