/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/signage/location/route";
import { GET as getOwnPlaces } from "@/app/api/signage/own-places/route";
import { KEY, positions, resetServersApi } from "../../servers-api";

jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    token === "bad" ? null : { userId: token, organizationId: "org_a" },
}));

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
    const res = await GET(request);
    expect(await res.json()).toEqual({
      lat: 1.43,
      lon: 103.77,
      name: "Singapore",
      source: "ip",
    });
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("flags the fallback when the location is unknown", async () => {
    const res = await GET(
      new NextRequest("http://localhost:3073/api/signage/location"),
    );
    const body = await res.json();
    expect(body.source).toBe("fallback");
    expect(body.name).not.toBe("London");
  });
});

describe("the home in a profile", () => {
  const HOME = { lat: -17.79, lon: 31.05 };
  const WORK = { lat: -17.83, lon: 31.06 };
  const ask = (path: string, who = "mum") =>
    Object.assign(
      new NextRequest(`https://home.example/api/signage/${path}`, {
        headers: { cookie: `family_access=${who}` },
      }),
      { geo: { latitude: "-20.15", longitude: "28.58", city: "Bulawayo" } },
    );
  const locate = async (path: string, who?: string) =>
    (await GET(ask(path, who))).json();

  beforeEach(() => {
    resetServersApi();
    process.env.SERVERS_API_KEY = KEY;
    positions.set("mum", { home: HOME, work: WORK });
  });

  it("comes before the guess, by the name Home", async () => {
    const home = { ...HOME, name: "Home", source: "home" };
    expect(await locate("location")).toEqual(home);
    expect(await locate("location?tz=Africa/Harare")).toEqual(home);
  });

  it("isn't used where the clock is set for another part of the world", async () => {
    expect(await locate("location?tz=Asia/Singapore")).not.toMatchObject(HOME);
  });

  it("leaves the guess to someone without one, such as a child", async () => {
    const guess = await locate("location", "zoe");
    expect(guess).toMatchObject({ name: "Bulawayo", source: "ip" });
    expect(guess).not.toHaveProperty("unsure");
  });

  it("still answers, and says so, when the profile can't be read", async () => {
    const said = jest.spyOn(console, "warn").mockImplementation();
    positions.set("mum", "broken");
    expect(await locate("location")).toMatchObject({
      name: "Bulawayo",
      unsure: true,
    });
    expect((await getOwnPlaces(ask("own-places"))).status).toBe(503);
    said.mockRestore();
  });

  it("offers home and work only to the person themselves", async () => {
    const own = await getOwnPlaces(ask("own-places"));
    expect(own.headers.get("cache-control")).toContain("no-store");
    expect(await own.json()).toEqual({
      home: { ...HOME, name: "Home" },
      work: { ...WORK, name: "Work" },
    });
    expect((await getOwnPlaces(ask("own-places", "bad"))).status).toBe(401);
  });
});
