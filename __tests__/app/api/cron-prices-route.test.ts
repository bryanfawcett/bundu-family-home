/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const fetchAllStockPrices = jest.fn();
jest.mock("@/lib/services/price-fetcher", () => ({
  fetchAllStockPrices: () => fetchAllStockPrices(),
}));

// The env singleton is read at module load, so load the route per test.
function loadGet(): typeof import("@/app/api/cron/prices/route").GET {
  let get!: typeof import("@/app/api/cron/prices/route").GET;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    get = require("@/app/api/cron/prices/route").GET;
  });
  return get;
}

function cronRequest() {
  return new NextRequest("https://home.mukoko.com/api/cron/prices?type=eod", {
    headers: { authorization: "Bearer s3cret" },
  });
}

describe("GET /api/cron/prices", () => {
  const env = { ...process.env };
  beforeEach(() => {
    fetchAllStockPrices.mockReset();
    process.env.CRON_SECRET = "s3cret";
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it("skips cleanly with a warning when COUCHDB_URL is unset", async () => {
    delete process.env.COUCHDB_URL;
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const res = await loadGet()(cronRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ skipped: true });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("COUCHDB_URL"));
    expect(fetchAllStockPrices).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("still requires the cron secret first", async () => {
    delete process.env.COUCHDB_URL;
    const res = await loadGet()(
      new NextRequest("https://home.mukoko.com/api/cron/prices?type=eod"),
    );
    expect(res.status).toBe(401);
  });

  it("fetches prices when CouchDB is configured", async () => {
    process.env.COUCHDB_URL = "https://couch.example.com";
    fetchAllStockPrices.mockResolvedValue({ success: 1 });
    const res = await loadGet()(cronRequest());
    expect(res.status).toBe(200);
    expect(fetchAllStockPrices).toHaveBeenCalledTimes(1);
  });
});
