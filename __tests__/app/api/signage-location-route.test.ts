/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/signage/location/route";

describe("GET /api/signage/location", () => {
  const fetchSpy = jest.fn();
  beforeEach(() => {
    fetchSpy.mockReset();
    global.fetch = fetchSpy as unknown as typeof fetch;
  });

  it("answers from Cloudflare's location without calling a third party", async () => {
    const request = Object.assign(
      new NextRequest("https://home.bundu.family/api/signage/location"),
      {
        geo: {
          latitude: "1.43",
          longitude: "103.77",
          city: "Singapore",
          country: "SG",
        },
      },
    );
    const res = GET(request);
    expect(await res.json()).toEqual({
      lat: 1.43,
      lon: 103.77,
      name: "Singapore, SG",
      source: "ip",
    });
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("flags the fallback when the location is unknown", async () => {
    const res = GET(
      new NextRequest("http://localhost:3073/api/signage/location"),
    );
    const body = await res.json();
    expect(body.source).toBe("fallback");
    expect(body.name).not.toBe("London");
  });
});
