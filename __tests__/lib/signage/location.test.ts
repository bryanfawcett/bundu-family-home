import {
  FALLBACK_LOCATION,
  locationFromGeoHeaders,
  persistableLocation,
  shouldRedetect,
  shouldReplaceLocation,
} from "@/lib/signage/location";

function headers(values: Record<string, string>) {
  return { get: (name: string) => values[name] ?? null };
}

describe("locationFromGeoHeaders", () => {
  it("reads Vercel geo headers and decodes the URI-encoded city", () => {
    expect(
      locationFromGeoHeaders(
        headers({
          "x-vercel-ip-latitude": "1.4300",
          "x-vercel-ip-longitude": "103.7700",
          "x-vercel-ip-city": "Woodlands%20New%20Town",
          "x-vercel-ip-country": "SG",
        }),
      ),
    ).toEqual({
      lat: 1.43,
      lon: 103.77,
      name: "Woodlands New Town, SG",
      source: "ip",
    });
  });

  it("decodes non-ASCII city names", () => {
    const loc = locationFromGeoHeaders(
      headers({
        "x-vercel-ip-latitude": "-25.97",
        "x-vercel-ip-longitude": "32.57",
        "x-vercel-ip-city": "Maput%C3%B3",
        "x-vercel-ip-country": "MZ",
      }),
    );
    expect(loc.name).toBe("Maputó, MZ");
  });

  it("keeps a malformed city as-is instead of throwing", () => {
    const loc = locationFromGeoHeaders(
      headers({
        "x-vercel-ip-latitude": "-17.83",
        "x-vercel-ip-longitude": "31.05",
        "x-vercel-ip-city": "Harare%E0",
      }),
    );
    expect(loc).toMatchObject({ name: "Harare%E0", source: "ip" });
  });

  it("names the spot by country, then generically, when the city is missing", () => {
    const coords = {
      "x-vercel-ip-latitude": "-17.83",
      "x-vercel-ip-longitude": "31.05",
    };
    expect(
      locationFromGeoHeaders(
        headers({ ...coords, "x-vercel-ip-country": "ZW" }),
      ).name,
    ).toBe("ZW");
    expect(locationFromGeoHeaders(headers(coords)).name).toBe("Your location");
  });

  it("returns the flagged fallback when headers are missing or invalid", () => {
    expect(locationFromGeoHeaders(headers({}))).toEqual(FALLBACK_LOCATION);
    expect(FALLBACK_LOCATION.source).toBe("fallback");
    expect(
      locationFromGeoHeaders(
        headers({
          "x-vercel-ip-latitude": "abc",
          "x-vercel-ip-longitude": "31.05",
        }),
      ).source,
    ).toBe("fallback");
    expect(
      locationFromGeoHeaders(
        headers({
          "x-vercel-ip-latitude": "95",
          "x-vercel-ip-longitude": "31.05",
        }),
      ).source,
    ).toBe("fallback");
  });

  it("never falls back to London", () => {
    expect(locationFromGeoHeaders(headers({})).name).not.toBe("London");
  });
});

describe("shouldRedetect", () => {
  const london = { lat: 51.5074, lon: -0.1278, name: "London" };

  it("detects when nothing is saved", () => {
    expect(shouldRedetect(null)).toBe(true);
  });

  it("re-detects the old hard-coded London fallback", () => {
    expect(shouldRedetect(london)).toBe(true);
  });

  it("re-detects a fallback location", () => {
    expect(shouldRedetect(FALLBACK_LOCATION)).toBe(true);
  });

  it("keeps manual choices sticky, even London", () => {
    expect(shouldRedetect({ ...london, source: "manual" })).toBe(false);
    expect(
      shouldRedetect({
        lat: 1.35,
        lon: 103.8,
        name: "Singapore",
        source: "manual",
      }),
    ).toBe(false);
  });

  it("keeps a real London chosen in settings (Nominatim precision)", () => {
    expect(
      shouldRedetect({ lat: 51.5074456, lon: -0.1277653, name: "London" }),
    ).toBe(false);
  });

  it("refreshes detected locations so GPS can upgrade an IP guess", () => {
    expect(
      shouldRedetect({
        lat: 1.43,
        lon: 103.77,
        name: "Woodlands",
        source: "gps",
      }),
    ).toBe(true);
    expect(
      shouldRedetect({
        lat: -17.83,
        lon: 31.05,
        name: "Harare, ZW",
        source: "ip",
      }),
    ).toBe(true);
  });

  it("keeps a location saved before sources existed (may be manual)", () => {
    expect(shouldRedetect({ lat: -17.83, lon: 31.05, name: "Harare" })).toBe(
      false,
    );
  });
});

describe("persistableLocation", () => {
  it("never persists a fallback location", () => {
    expect(persistableLocation(FALLBACK_LOCATION)).toBeNull();
  });

  it("drops the old London fallback", () => {
    expect(
      persistableLocation({ lat: 51.5074, lon: -0.1278, name: "London" }),
    ).toBeNull();
  });

  it("persists manual, GPS and IP locations", () => {
    for (const source of ["manual", "gps", "ip"] as const) {
      const loc = { lat: 1.43, lon: 103.77, name: "Woodlands", source };
      expect(persistableLocation(loc)).toEqual(loc);
    }
    const manualLondon = {
      lat: 51.5074,
      lon: -0.1278,
      name: "London",
      source: "manual" as const,
    };
    expect(persistableLocation(manualLondon)).toEqual(manualLondon);
  });

  it("passes null through", () => {
    expect(persistableLocation(null)).toBeNull();
  });
});

describe("shouldReplaceLocation", () => {
  const gps = {
    lat: 1.43,
    lon: 103.77,
    name: "Woodlands",
    source: "gps" as const,
  };
  const ip = {
    lat: 1.35,
    lon: 103.8,
    name: "Singapore, SG",
    source: "ip" as const,
  };

  it("never replaces a manual choice", () => {
    expect(shouldReplaceLocation({ ...ip, source: "manual" }, gps)).toBe(false);
  });

  it("never lets a coarser result overwrite a finer one", () => {
    expect(shouldReplaceLocation(gps, ip)).toBe(false);
    expect(shouldReplaceLocation(ip, FALLBACK_LOCATION)).toBe(false);
  });

  it("upgrades to a finer or equal result", () => {
    expect(shouldReplaceLocation(ip, gps)).toBe(true);
    expect(shouldReplaceLocation(gps, { ...gps, lat: 1.44 })).toBe(true);
    expect(shouldReplaceLocation(FALLBACK_LOCATION, ip)).toBe(true);
  });

  it("replaces nothing saved and the old London fallback", () => {
    expect(shouldReplaceLocation(null, FALLBACK_LOCATION)).toBe(true);
    expect(
      shouldReplaceLocation(
        { lat: 51.5074, lon: -0.1278, name: "London" },
        FALLBACK_LOCATION,
      ),
    ).toBe(true);
  });
});
