import { detectSignageLocation } from "@/lib/signage/detect-location";

const ipResponse = {
  lat: -17.83,
  lon: 31.05,
  name: "Harare, ZW",
  source: "ip",
};

function mockFetch() {
  return jest.fn(async (url: string) => {
    if (url.startsWith("/api/signage/location")) {
      return { ok: true, json: async () => ipResponse } as Response;
    }
    if (url.includes("nominatim")) {
      return {
        ok: true,
        json: async () => ({ address: { city: "Woodlands" } }),
      } as Response;
    }
    throw new Error(`unexpected ${url}`);
  });
}

function mockGeolocation(
  impl: (ok: PositionCallback, fail: PositionErrorCallback) => void,
  permission: PermissionState = "granted",
) {
  const getCurrentPosition = jest.fn(impl);
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: jest.fn(async () => ({ state: permission })) },
  });
  return getCurrentPosition;
}

describe("detectSignageLocation", () => {
  beforeEach(() => {
    global.fetch = mockFetch() as unknown as typeof fetch;
  });

  it("uses browser geolocation when it answers, named by reverse geocode", async () => {
    mockGeolocation((ok) =>
      ok({
        coords: { latitude: 1.43, longitude: 103.77 },
      } as GeolocationPosition),
    );
    const seen: unknown[] = [];
    await detectSignageLocation((loc) => seen.push(loc));
    expect(seen.at(-1)).toEqual({
      lat: 1.43,
      lon: 103.77,
      name: "Woodlands",
      source: "gps",
    });
  });

  it("falls back to the IP route when geolocation is denied", async () => {
    mockGeolocation((_ok, fail) =>
      fail({ code: 1, message: "denied" } as GeolocationPositionError),
    );
    const seen: unknown[] = [];
    await detectSignageLocation((loc) => seen.push(loc));
    expect(seen).toEqual([ipResponse]);
  });

  it("skips the geolocation call entirely when permission is denied", async () => {
    const getCurrentPosition = mockGeolocation(() => {}, "denied");
    const seen: unknown[] = [];
    await detectSignageLocation((loc) => seen.push(loc));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(seen).toEqual([ipResponse]);
  });

  it("returns the flagged fallback when the route is unreachable", async () => {
    mockGeolocation(() => {}, "denied");
    global.fetch = jest.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const seen: Array<{ source?: string }> = [];
    await detectSignageLocation((loc) => seen.push(loc));
    expect(seen).toHaveLength(1);
    expect(seen[0].source).toBe("fallback");
  });
});
