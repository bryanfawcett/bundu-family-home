/** @jest-environment node */
import { NextRequest } from "next/server";
import { DELETE, GET, PUT } from "@/app/api/family/addresses/route";
import { KEY, resetServersApi, savedAddresses } from "../../servers-api";

jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    token === "bad" ? null : { userId: token, organizationId: "org_a" },
}));

const realFetch = global.fetch;
const map = jest.fn();
const ask = (route: typeof GET, body?: object, token = "ada", method = "GET") =>
  route(
    new NextRequest("https://home.example/api/family/addresses", {
      method,
      headers: { cookie: `family_access=${token}` },
      ...(body && { body: JSON.stringify(body) }),
    }),
  );
const put = (body: object, token?: string) => ask(PUT, body, token, "PUT");
const asked = () =>
  map.mock.calls.map(([url]) => new URL(url).searchParams.get("q"));

beforeEach(() => {
  resetServersApi();
  process.env.SERVERS_API_KEY = KEY;
  map.mockReset().mockResolvedValue(
    Response.json([
      { category: "shop", lat: "1", lon: "1", display_name: "A shop" },
      {
        category: "highway",
        lat: "-17.80123",
        lon: "31.04567",
        display_name: "",
      },
    ]),
  );
  global.fetch = map as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = realFetch;
});

it("saves an address with roughly where it is", async () => {
  const address = "Flat 4, 12B Lomagundi Road, Avondale, Harare";
  expect((await put({ kind: "home", address })).status).toBe(200);
  // The map never hears which house it is, and its answer isn't kept.
  expect(asked()).toEqual(["Lomagundi Road, Avondale, Harare"]);
  expect(map.mock.calls[0][1].cf).toEqual({ cacheTtl: 0 });
  expect(savedAddresses.get("ada")).toEqual({
    home: { address, latitude: -17.8, longitude: 31.05 },
  });
  expect(await (await ask(GET)).json()).toEqual({
    data: { home: address, work: null, canSave: true },
  });
});

it("asks for the suburb when the street isn't on the map", async () => {
  map.mockResolvedValueOnce(Response.json([]));
  await put({ kind: "work", address: "7 New Close, Avondale, Harare" });
  expect(asked()).toEqual(["New Close, Avondale, Harare", "Avondale, Harare"]);
});

it("saves without a point, and logs no address, when the map is down", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation();
  map.mockRejectedValue(new Error("no route to Secret Street"));
  await put({ kind: "home", address: "1 Secret Street" });
  expect(savedAddresses.get("ada")).toEqual({
    home: { address: "1 Secret Street" },
  });
  expect(JSON.stringify(warn.mock.calls)).not.toContain("Secret");
  warn.mockRestore();
});

it("removes an address", async () => {
  await put({ kind: "home", address: "Avondale" });
  await ask(DELETE, { kind: "home" }, "ada", "DELETE");
  expect((await (await ask(GET)).json()).data.home).toBeNull();
});

it("keeps to adults, and to what is an address", async () => {
  expect(
    (await put({ kind: "home", address: "Avondale" }, "child")).status,
  ).toBe(403);
  expect((await put({ kind: "home", address: "Avondale" }, "bad")).status).toBe(
    401,
  );
  expect((await put({ kind: "school", address: "Avondale" })).status).toBe(400);
  expect((await put({ kind: "home", address: "x".repeat(301) })).status).toBe(
    400,
  );
});
