import {
  detectSignageLocation,
  locateHere,
  NotAllowedError,
} from "@/lib/signage/detect-location";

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
    if (url === "/api/signage/places?lat=1.43&lon=103.77") {
      return {
        ok: true,
        json: async () => ({ name: "Woodlands" }),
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

  it("uses browser geolocation when it answers, rounded and named", async () => {
    mockGeolocation((ok) =>
      ok({
        coords: { latitude: 1.4312, longitude: 103.7689, accuracy: 40 },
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

  it.each(["denied", "prompt"] as const)(
    "never asks by itself when the permission is %s",
    async (permission) => {
      const getCurrentPosition = mockGeolocation(() => {}, permission);
      const seen: unknown[] = [];
      await detectSignageLocation((loc) => seen.push(loc));
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(seen).toEqual([ipResponse]);
    },
  );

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

  it("sends this device's time zone with the question", async () => {
    mockGeolocation(() => {}, "denied");
    await detectSignageLocation(() => {});
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    expect(global.fetch).toHaveBeenCalledWith(
      `/api/signage/location?tz=${encodeURIComponent(timeZone)}`,
      expect.anything(),
    );
  });
});

describe("locateHere", () => {
  it("refuses a position too rough to help", async () => {
    mockGeolocation((ok) =>
      ok({
        coords: { latitude: 1.4, longitude: 103.8, accuracy: 60_000 },
      } as GeolocationPosition),
    );
    await expect(locateHere()).rejects.toThrow("Too rough");
  });

  it("says when it was not allowed", async () => {
    mockGeolocation((_ok, fail) =>
      fail({ code: 1, message: "denied" } as GeolocationPositionError),
    );
    await expect(locateHere()).rejects.toThrow(NotAllowedError);
  });
});
