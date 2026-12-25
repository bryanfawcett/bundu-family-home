/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET as readShares, PUT } from "@/app/api/family/stocks/route";
import { POST as join } from "@/app/api/family/join/route";
import { GET } from "@/app/api/signage/stocks/route";
import { GET as search } from "@/app/api/signage/stocks/search/route";
import type { FamilySession } from "@/lib/auth/workos";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { resetRooms } from "../../cloudflare-workers";
import { KEY, resetServersApi, sessions } from "../../servers-api";

const PEOPLE: Record<string, FamilySession> = {
  parent: { userId: "parent", organizationId: "org_a", isGuardian: true },
  child: { userId: "child", organizationId: "org_a", isGuardian: false },
  stranger: { userId: "stranger", organizationId: "org_b", isGuardian: true },
};
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, who: string) =>
    PEOPLE[who] ?? null,
}));

type Handler = (request: NextRequest) => Promise<Response>;
const call = (handler: Handler, who: string, body?: object, query = "") =>
  handler(
    new NextRequest(`https://home.example/api${query}`, {
      method: body ? "PUT" : "GET",
      headers: { cookie: `family_access=${who}` },
      ...(body && { body: JSON.stringify(body) }),
    }),
  );
const followed = async (who: string) =>
  (await (await call(GET, who)).json()).symbols;
const choose = async (who: string, symbols: unknown) =>
  (await call(PUT, who, { symbols })).status;

/** What Yahoo says of each share. One that isn't here can't be found. */
let market: Record<string, object>;
let asked: string[];
const realFetch = global.fetch;

beforeEach(async () => {
  resetRooms();
  resetServersApi();
  sessions.clear();
  process.env.SERVERS_API_KEY = KEY;
  delete process.env.SIGNAGE_STOCK_SYMBOLS;
  jest.spyOn(console, "error").mockImplementation();
  market = {};
  asked = [];
  global.fetch = jest.fn(async (url: string) => {
    asked.push(url);
    const symbol = decodeURIComponent(new URL(url).pathname.split("/").pop()!);
    const meta = market[symbol];
    return meta
      ? Response.json({ chart: { result: [{ meta }] } })
      : new Response(null, { status: 404 });
  }) as unknown as typeof fetch;

  for (const [who, { organizationId, isGuardian }] of Object.entries(PEOPLE)) {
    sessions.set(who, { org: organizationId, isGuardian });
    await call(join, who, { name: who });
  }
});
afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

it("shows the usual shares until a parent chooses, then theirs to all", async () => {
  expect(await followed("child")).toEqual(SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS);
  expect(await choose("parent", ["NPN.JO", "KO", "KO"])).toBe(200);
  expect(await followed("child")).toEqual(["NPN.JO", "KO"]);
  // Another family keeps its own.
  expect(await followed("stranger")).toEqual(
    SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS,
  );

  expect(await choose("parent", [])).toBe(200);
  expect(await followed("child")).toEqual([]);
  expect(await choose("parent", null)).toBe(200);
  expect(await followed("child")).toEqual(SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS);
});

it("lets only a parent choose, and says who may", async () => {
  expect(await choose("child", ["KO"])).toBe(403);
  expect(await choose("nobody", ["KO"])).toBe(401);
  expect(await followed("parent")).toEqual(
    SIGNAGE_CONFIG.DEFAULT_STOCK_SYMBOLS,
  );
  const may = async (who: string) =>
    (await (await call(readShares, who)).json()).data.canChange;
  expect([await may("parent"), await may("child")]).toEqual([true, false]);
});

it("refuses what isn't a list of shares, or is too long", async () => {
  const many = Array(SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS + 1).fill("A");
  for (const bad of [many, ["../x"], [""], [7], "KO", undefined]) {
    expect(await choose("parent", bad)).toBe(400);
  }
});

it("gives names, and prices in whole money", async () => {
  market = {
    "NPN.JO": {
      currency: "ZAc",
      regularMarketPrice: 73551,
      chartPreviousClose: 73551 / 1.01,
      longName: "Naspers Limited",
    },
    KO: { currency: "USD", regularMarketPrice: 70, shortName: "Coca-Cola" },
  };
  await choose("parent", ["NPN.JO", "GONE", "KO"]);
  const { stocks } = await (await call(GET, "child")).json();
  expect(stocks).toEqual([
    {
      symbol: "NPN.JO",
      name: "Naspers Limited",
      price: 735.51,
      currency: "ZAR",
      changePercent: expect.closeTo(1),
    },
    {
      symbol: "KO",
      name: "Coca-Cola",
      price: 70,
      currency: "USD",
      changePercent: null,
    },
  ]);
});

it("finds shares by name, and leaves out what isn't one", async () => {
  global.fetch = jest.fn(async (url: string) => {
    asked.push(url);
    return Response.json({
      quotes: [
        {
          symbol: "TSLA",
          quoteType: "EQUITY",
          longname: "Tesla, Inc.",
          exchDisp: "NASDAQ",
        },
        { symbol: "XTSLA=F", quoteType: "FUTURE", shortname: "Future" },
      ],
    });
  }) as unknown as typeof fetch;
  const response = await call(search, "parent", undefined, "?q=tesla%26x");
  expect(await response.json()).toEqual({
    found: [{ symbol: "TSLA", name: "Tesla, Inc.", exchange: "NASDAQ" }],
  });
  expect(asked.at(-1)).toContain("q=tesla%26x&");
  expect((await call(search, "parent")).status).toBe(400);
  global.fetch = jest.fn().mockRejectedValue(new Error("down"));
  jest.spyOn(console, "warn").mockImplementation();
  expect((await call(search, "parent", undefined, "?q=x")).status).toBe(503);
});
