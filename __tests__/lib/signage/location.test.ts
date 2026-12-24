import {
  FALLBACK_LOCATION,
  locationFromGeo,
  persistableLocation,
  shouldRedetect,
  shouldReplaceLocation,
} from "@/lib/signage/location";

describe("locationFromGeo", () => {
  const harare = { latitude: "-17.83", longitude: "31.05" };

  it("reads the coordinates and names the city and country", () => {
    expect(
      locationFromGeo({
        latitude: "-25.97",
        longitude: "32.57",
        city: "Maputó",
        country: "MZ",
      }),
    ).toEqual({ lat: -25.97, lon: 32.57, name: "Maputó", source: "ip" });
  });

  it("names the spot by city or country alone, then generically", () => {
    expect(locationFromGeo({ ...harare, city: "Harare" }).name).toBe("Harare");
    expect(locationFromGeo({ ...harare, country: "ZW" }).name).toBe("ZW");
    expect(locationFromGeo(harare).name).toBe("Your location");
  });

  it("returns the flagged fallback when coordinates are missing or invalid", () => {
    expect(FALLBACK_LOCATION.source).toBe("fallback");
    for (const geo of [
      undefined,
      {},
      { country: "ZW" },
      { ...harare, latitude: "abc" },
      { ...harare, latitude: "95" },
      { ...harare, longitude: " " },
    ]) {
      expect(locationFromGeo(geo)).toEqual(FALLBACK_LOCATION);
    }
  });

  it("never falls back to London", () => {
    expect(locationFromGeo(undefined).name).not.toBe("London");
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
    expect(persistableLocation(manualLondon)).toEqual({
      ...manualLondon,
      lat: 51.51,
      lon: -0.13,
    });
  });

  it("rounds an exact place saved by an earlier version", () => {
    expect(
      persistableLocation({
        lat: 1.42987,
        lon: 103.77413,
        name: "Woodlands",
        source: "gps",
      }),
    ).toEqual({ lat: 1.43, lon: 103.77, name: "Woodlands", source: "gps" });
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

describe("a home from a profile", () => {
  const home = {
    lat: -17.79,
    lon: 31.05,
    name: "Home",
    source: "home" as const,
  };
  const guess = {
    lat: -20.15,
    lon: 28.58,
    name: "Bulawayo",
    source: "ip" as const,
  };

  it("goes when it leaves the profile, but not when that can't be read", () => {
    expect(shouldReplaceLocation(home, guess)).toBe(true);
    expect(shouldReplaceLocation(home, { ...guess, unsure: true })).toBe(false);
  });

  it("gives way to the device's own position and to a choice by hand", () => {
    expect(shouldReplaceLocation({ ...home, source: "gps" }, home)).toBe(false);
    expect(shouldReplaceLocation({ ...home, source: "manual" }, home)).toBe(
      false,
    );
  });

  it("is never left in a browser that others may use", () => {
    expect(persistableLocation(home)).toBeNull();
  });
});
