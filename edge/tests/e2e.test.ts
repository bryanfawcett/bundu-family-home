// End to end: the built Worker under `wrangler dev`, with a stand-in
// `mukoko-weather-api` (tests/stub-weather-api) behind its WEATHER_API
// service binding, and a stand-in Nyuchi API (tests/stub-nyuchi-api) at
// NYUCHI_API_URL. Its secrets come from a LOCAL Secrets Store, seeded here
// with fresh random values, exactly as the Worker reads the account's
// store in production. Needs `npm run build` first; `npm test` does that.
//
// What it holds home.mukoko.com to (mukoko-home#30, P0 and P1):
// - health; the shells render with no placeholder left; signed out by
//   default; a sealed session shows the signed-in state, escaped;
// - sign-in redirects to WorkOS with a state cookie; a forged callback is
//   refused; sign-out is POST from this origin only;
// - the CSP allows only bundled scripts from this origin (decision H1):
//   each shell has exactly one, from /_assets/, and nothing is inline;
// - each BFF route reaches its backend (the weather Worker through the
//   binding, the Nyuchi API directly), answers display-ready JSON with a
//   private cache lifetime, and falls back (never 5xx, never cached) when
//   the backend fails, is slow or answers nonsense (the chaos tests);
// - news is read as the person when signed in (the RFC 8693 exchange with
//   the key pair from the store), and publicly otherwise;
// - each widget in the shells reads only fields its route answers;
// - the pages' heading structure and labels (the a11y checks).
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

const APP_PORT = 8877;
const STUB_PORT = 8879;
const NYUCHI_PORT = 8881;
const APP = `http://127.0.0.1:${APP_PORT}`;
const STUB = `http://127.0.0.1:${STUB_PORT}`;
const NYUCHI = `http://127.0.0.1:${NYUCHI_PORT}`;
// The store id in wrangler.jsonc. wrangler dev reads a LOCAL store with
// this id from --persist-to, never the account's.
const STORE_ID = "56f84bfa8a564c54a95dbf4f4b4281b4";
// Fresh secrets per run, as the owner would hold them in the store.
const SECRET = randomBytes(32).toString("base64url");
const CLIENT_ID = `client_${randomBytes(6).toString("hex")}`;
const STORE: Record<string, string> = {
  MUKOKO_HOME_WORKOS_API_KEY: `sk_test_${randomBytes(8).toString("hex")}`,
  MUKOKO_HOME_SESSION_SECRET: SECRET,
  MUKOKO_HOME_NYUCHI_API_CLIENT_ID: CLIENT_ID,
  MUKOKO_HOME_NYUCHI_API_CLIENT_SECRET: randomBytes(24).toString("base64url"),
};
const STATE_DIR = mkdtempSync(join(tmpdir(), "mukoko-home-e2e-"));
const HARARE = "lat=-17.83&lon=31.05";

const procs: ChildProcess[] = [];

function dev(args: string[]): ChildProcess {
  const p = spawn(
    "npx",
    ["wrangler", "dev", ...args, "--show-interactive-dev-session=false"],
    {
      stdio: "ignore",
      // Its own process group, so afterAll stops wrangler and workerd too,
      // not only the npx wrapper.
      detached: true,
      env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    },
  );
  procs.push(p);
  return p;
}

async function waitFor(url: string, ms: number): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(url, { redirect: "manual" });
      if (r.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} did not come up`);
}

const get = (base: string, path: string, init: RequestInit = {}) =>
  fetch(base + path, { redirect: "manual", ...init });

async function stubMode(
  mode: "ok" | "fail" | "slow" | "garbage" | "offset",
): Promise<void> {
  const r = await get(STUB, `/__mode?mode=${mode}`);
  expect(r.status).toBe(200);
}

async function nyuchiMode(
  mode: "ok" | "fail" | "slow" | "noperson" | "refuse" | "slowexchange",
): Promise<void> {
  const r = await get(NYUCHI, `/__mode?mode=${mode}`);
  expect(r.status).toBe(200);
}

type Seen = {
  method: string;
  path: string;
  authorization: string | null;
  clientId: string | null;
  hasClientSecret: boolean;
  grant: string | null;
};
const nyuchiSeen = async (): Promise<Seen[]> =>
  (await (await get(NYUCHI, "/__seen")).json()) as Seen[];

/** Wait until the binding reaches the stand-in (the dev registry). */
async function waitForBinding(ms: number): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const r = await get(APP, "/api/status");
    if (r.status === 200 && (await r.json()).status === "ok") return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("the WEATHER_API binding never reached the stand-in");
}

beforeAll(async () => {
  for (const f of [
    "worker/build/index.js",
    "dist/tpl/home.html",
    "dist/tpl/wall.html",
  ]) {
    if (!existsSync(f)) throw new Error(`Build first (${f}): npm run build`);
  }
  // The local Secrets Store, as the owner fills the account's.
  for (const [name, value] of Object.entries(STORE)) {
    execFileSync(
      "npx",
      [
        "wrangler",
        "secrets-store",
        "secret",
        "create",
        STORE_ID,
        "--name",
        name,
        "--value",
        value,
        "--scopes",
        "workers",
        "--persist-to",
        STATE_DIR,
      ],
      {
        stdio: "ignore",
        env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
      },
    );
  }
  dev([
    "--config",
    "tests/stub-weather-api/wrangler.jsonc",
    "--port",
    String(STUB_PORT),
    "--inspector-port",
    "9379",
    "--ip",
    "127.0.0.1",
  ]);
  dev([
    "--config",
    "tests/stub-nyuchi-api/wrangler.jsonc",
    "--port",
    String(NYUCHI_PORT),
    "--inspector-port",
    "9381",
    "--ip",
    "127.0.0.1",
  ]);
  await waitFor(`${STUB}/health`, 180_000);
  await waitFor(`${NYUCHI}/__seen`, 180_000);
  dev([
    "--env",
    "dev",
    "--port",
    String(APP_PORT),
    "--inspector-port",
    "9377",
    "--ip",
    "127.0.0.1",
    "--persist-to",
    STATE_DIR,
    "--var",
    `APP_URL:${APP}`,
    "--var",
    "WORKOS_CLIENT_ID:client_e2e",
    "--var",
    `NYUCHI_API_URL:${NYUCHI}`,
  ]);
  await waitFor(`${APP}/health`, 180_000);
  await waitForBinding(60_000);
});

afterAll(() => {
  for (const p of procs) {
    try {
      if (p.pid) process.kill(-p.pid, "SIGTERM");
    } catch {
      p.kill("SIGTERM");
    }
  }
  rmSync(STATE_DIR, { recursive: true, force: true });
});

/** A session cookie sealed exactly as worker/src/session.rs seals one. */
function sealedSession(name: string): string {
  const key = createHash("sha256")
    .update(Buffer.from("mukoko-home/session/v1\0"))
    .update(SECRET)
    .digest();
  const now = Math.floor(Date.now() / 1000);
  // A fresh access token per session (jti), as WorkOS issues them, so the
  // BFF's person-token cache (keyed by the token's hash) sees each apart.
  const claims = Buffer.from(
    JSON.stringify({
      exp: now + 3600,
      sid: "session_e2e",
      jti: randomBytes(8).toString("hex"),
    }),
  ).toString("base64url");
  const session = {
    uid: "user_e2e",
    email: "tendai@example.com",
    name,
    access_token: `eyJhbGciOiJSUzI1NiJ9.${claims}.sig`,
    refresh_token: "rt",
    access_exp: now + 3600,
    exp: now + 3600,
  };
  // A fresh random nonce per seal, as the Worker uses: never a constant.
  const nonce = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, nonce);
  const ct = Buffer.concat([
    c.update(JSON.stringify(session)),
    c.final(),
    c.getAuthTag(),
  ]);
  const value = Buffer.concat([nonce, ct]).toString("base64url");
  return `__Host-mukoko_home_session=v1.${value}`;
}

function noPlaceholders(html: string) {
  expect(html).not.toMatch(/\{\{[a-z_ ]+\}\}/);
  // The CSP is `style-src 'self'`: no inline style attributes or blocks.
  expect(html).not.toMatch(/\sstyle=|<style/);
}

/** Every <script> is an external, bundled file from this origin. */
function onlyBundledScripts(html: string): string[] {
  const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  for (const [, attrs, body] of tags) {
    expect(attrs).toMatch(/\ssrc="\/_assets\/[^"]+\.js"/);
    expect(body.trim()).toBe("");
  }
  return tags.map(([, attrs]) => /src="([^"]+)"/.exec(attrs)![1]);
}

describe("home.mukoko.com", () => {
  it("answers health", async () => {
    const r = await get(APP, "/health");
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({
      status: "ok",
      service: "mukoko-home",
      auth: "configured",
      api: "configured",
      bindings: { WEATHER_API: "bound" },
    });
  });

  it("renders home signed out, with only the one island script", async () => {
    const r = await get(APP, "/");
    expect(r.status).toBe(200);
    const csp = r.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(r.headers.get("cache-control")).toContain("no-store");
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="out"');
    expect(html).toContain("/sign-in?return_to=%2F");
    // The widgets are in the signed-in block, which CSS hides signed out,
    // and the script does nothing for a signed-out visitor.
    expect(html).toContain('data-widgets="home"');
    expect(onlyBundledScripts(html)).toHaveLength(1);
  });

  it("renders home signed in from a sealed session, escaped", async () => {
    const r = await get(APP, "/", {
      headers: { cookie: sealedSession("<b>Tendai</b>") },
    });
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="in"');
    expect(html).toContain("&lt;b&gt;Tendai&lt;/b&gt;");
    expect(html).not.toContain("<b>Tendai</b>");
  });

  it("refuses a session sealed under another key", async () => {
    const r = await get(APP, "/", {
      headers: { cookie: "__Host-mukoko_home_session=v1.AAAAAAAAAAAAAAAA" },
    });
    expect(await r.text()).toContain('data-auth="out"');
    expect(r.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("renders wall mode with exactly one bundled island script", async () => {
    const r = await get(APP, "/wall");
    expect(r.status).toBe(200);
    expect(r.headers.get("permissions-policy")).toContain(
      "screen-wake-lock=(self)",
    );
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-refresh-seconds="300"');
    expect(html).toContain('data-widgets="wall"');
    const scripts = onlyBundledScripts(html);
    expect(scripts).toHaveLength(1);
    const js = await get(APP, scripts[0]);
    expect(js.status).toBe(200);
    expect(js.headers.get("content-type")).toContain("javascript");
    // The entry imports the shared island bundle; follow it.
    let code = await js.text();
    for (const [, dep] of code.matchAll(
      /(?:from|import)\s*"\.\/([^"]+\.js)"/g,
    )) {
      code += await (await get(APP, `/_assets/${dep}`)).text();
    }
    expect(code).toContain("wakeLock");
    expect(code).toContain("news.mukoko.com");
  });

  it("starts sign-in at WorkOS with a state cookie", async () => {
    const r = await get(APP, "/sign-in?return_to=%2Fwall");
    expect(r.status).toBe(302);
    const to = new URL(r.headers.get("location")!);
    expect(to.origin).toBe("https://api.workos.com");
    expect(to.searchParams.get("client_id")).toBe("client_e2e");
    expect(to.searchParams.get("redirect_uri")).toBe(`${APP}/auth/callback`);
    const state = to.searchParams.get("state")!;
    expect(state).toMatch(/^[0-9a-f]{32}$/);
    const cookie = r.headers.get("set-cookie")!;
    expect(cookie).toContain(`__Host-mukoko_home_auth=${state}.`);
    expect(cookie).toContain("HttpOnly");
    // A fresh state every time.
    const again = await get(APP, "/sign-in");
    expect(
      new URL(again.headers.get("location")!).searchParams.get("state"),
    ).not.toBe(state);
  });

  it("refuses a forged callback", async () => {
    const r = await get(APP, `/auth/callback?code=x&state=${"a".repeat(32)}`, {
      headers: { cookie: `__Host-mukoko_home_auth=${"b".repeat(32)}.Lw` },
    });
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/sign-in");
  });

  it("signs out by POST from this origin only", async () => {
    expect((await get(APP, "/sign-out")).status).toBe(405);
    const foreign = await get(APP, "/sign-out", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(foreign.status).toBe(403);
    const ok = await get(APP, "/sign-out", {
      method: "POST",
      headers: { origin: APP, cookie: sealedSession("Tendai") },
    });
    expect(ok.status).toBe(303);
    expect(ok.headers.get("location")).toContain(
      "/user_management/sessions/logout?session_id=session_e2e",
    );
    expect(ok.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("hides the shells and 404s unknown paths", async () => {
    expect((await get(APP, "/tpl/home.html")).status).toBe(404);
    const r = await get(APP, "/nowhere");
    expect(r.status).toBe(404);
    noPlaceholders(await r.text());
  });
});

describe("the BFF", () => {
  it("reaches the weather backend through the WEATHER_API binding", async () => {
    await stubMode("ok");
    const r = await get(APP, "/api/status");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("application/json");
    expect(await r.json()).toEqual({
      status: "ok",
      upstream: {
        service: "mukoko-weather-api",
        reachable: true,
        status: 200,
        version: "stub",
      },
    });
  });

  it("falls back when the backend fails (never a 5xx)", async () => {
    await stubMode("fail");
    try {
      const r = await get(APP, "/api/status");
      expect(r.status).toBe(200);
      expect(await r.json()).toMatchObject({
        status: "degraded",
        upstream: { reachable: true, status: 503, reason: "upstream error" },
      });
    } finally {
      await stubMode("ok");
    }
  });

  it("times out a slow backend and falls back", async () => {
    await stubMode("slow");
    try {
      const started = Date.now();
      const r = await get(APP, "/api/status");
      const took = Date.now() - started;
      expect(r.status).toBe(200);
      expect(await r.json()).toMatchObject({
        status: "degraded",
        upstream: { reachable: false, reason: "timeout" },
      });
      // The BFF's 5 s timeout, well before the stand-in's 8 s answer.
      expect(took).toBeLessThan(7_500);
    } finally {
      await stubMode("ok");
    }
  });

  it("answers JSON 404 for an unknown API route", async () => {
    const r = await get(APP, "/api/nothing");
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ detail: "Not found" });
  });
});

type Body = {
  status: string;
  widget?: string;
  reason?: string;
  location?: { lat: number; lon: number; source: string } | null;
  time?: { utc_offset_seconds: number; label: string; source: string };
  data?: Record<string, unknown> | null;
};
const read = async (path: string, init: RequestInit = {}) => {
  const r = await get(APP, path, init);
  return { r, body: (await r.json()) as Body };
};
const ROUTES = [
  "/api/weather/current",
  "/api/weather/forecast",
  "/api/weather/air-quality",
] as const;

describe("the BFF widget routes: weather (WEATHER_API binding)", () => {
  it("/api/weather/current: current conditions on the location's clock", async () => {
    await stubMode("ok");
    const { r, body } = await read(`/api/weather/current?${HARARE}`);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe(
      "private, max-age=300, stale-while-revalidate=600",
    );
    expect(body.status).toBe("ok");
    expect(body.widget).toBe("weather");
    expect(body.location).toMatchObject({
      lat: -17.83,
      lon: 31.05,
      source: "query",
    });
    const d = body.data as Record<string, any>;
    expect(d.temperature_c).toBe(28);
    expect(d.condition).toEqual({
      code: 1,
      label: "Mostly clear",
      group: "clear",
    });
    expect(d.wind_from).toBe("SE");
    expect(d.provider).toBe("tomorrow");
    // Tomorrow.io-style UTC instants, shown at UTC+2 (Harare's longitude).
    expect(body.time).toMatchObject({
      utc_offset_seconds: 7200,
      label: "UTC+2",
      source: "longitude",
    });
    expect(d.today.sunrise).toBe("05:41");
    expect(d.today.sunset).toBe("18:12");
    expect(d.next_hours.length).toBe(6);
    const local = new Date(Date.now() + 7_200_000).toISOString().slice(11, 16);
    expect(d.observed).toBe(local);
    // The binding carried the rounded point and no person token.
    const last = await (await get(STUB, "/__last")).json();
    expect(last).toMatchObject({ path: "/v1/weather", authorization: null });
    expect(last.query).toContain("lat=-17.83&lon=31.05");
  });

  it("uses the payload's utc_offset_seconds when it has one", async () => {
    await stubMode("offset");
    try {
      const { body } = await read(`/api/weather/current?${HARARE}`);
      expect(body.time).toMatchObject({
        utc_offset_seconds: 10800,
        source: "payload",
      });
      expect((body.data as any).today.sunrise).toBe("06:41");
    } finally {
      await stubMode("ok");
    }
  });

  it("/api/weather/forecast: five days, named on the location's calendar", async () => {
    const { r, body } = await read(`/api/weather/forecast?${HARARE}`);
    expect(r.headers.get("cache-control")).toContain("max-age=900");
    const days = (body.data as any).days as any[];
    expect(days.length).toBe(5);
    expect(days[0].day).toBe("Today");
    expect(days[1].day).toBe("Tomorrow");
    expect(days[2].label).toBe("Light rain");
    expect((body.data as any).attribution).toContain("Open-Meteo");
    const last = await (await get(STUB, "/__last")).json();
    expect(last).toMatchObject({ path: "/v1/forecast" });
    expect(last.query).toContain("days=6");
  });

  it("/api/weather/air-quality: the AQI, written out", async () => {
    const { r, body } = await read(`/api/weather/air-quality?${HARARE}`);
    expect(r.headers.get("cache-control")).toContain("max-age=1800");
    expect(body.data).toMatchObject({
      aqi: 42,
      level: "good",
      label: "Good",
      dominant: "PM2.5",
    });
  });

  it("finds a location with no query (the request's, or the default)", async () => {
    const { body } = await read("/api/weather/current");
    expect(body.status).toBe("ok");
    expect(["request", "default"]).toContain(body.location?.source);
  });

  it("refuses a bad point with a 400, without calling the backend", async () => {
    for (const q of ["lat=999&lon=0", "lat=x&lon=1", "lat=1"]) {
      const r = await get(APP, `/api/weather/current?${q}`);
      expect(r.status).toBe(400);
    }
  });

  for (const mode of ["fail", "garbage"] as const) {
    it(`falls back on a backend that answers ${mode} (never 5xx, never cached)`, async () => {
      await stubMode(mode);
      try {
        for (const path of ROUTES) {
          const { r, body } = await read(`${path}?${HARARE}`);
          expect(r.status, path).toBe(200);
          expect(body.status, path).toBe("degraded");
          expect(body.reason, path).toBe(
            mode === "fail" ? "upstream HTTP 503" : "not JSON",
          );
          expect(body.data, path).toBeNull();
          expect(r.headers.get("cache-control"), path).toBe(
            "private, no-store",
          );
        }
      } finally {
        await stubMode("ok");
      }
    });
  }

  it("times out a slow weather backend within the BFF's 5 s", async () => {
    await stubMode("slow");
    try {
      const started = Date.now();
      const { r, body } = await read(`/api/weather/current?${HARARE}`);
      expect(Date.now() - started).toBeLessThan(7_500);
      expect(r.status).toBe(200);
      expect(body).toMatchObject({ status: "degraded", reason: "timeout" });
    } finally {
      await stubMode("ok");
    }
  });
});

describe("the BFF widget routes: news (the Nyuchi API, directly)", () => {
  it("/api/news signed out: the public read, no token, no exchange", async () => {
    await nyuchiMode("ok");
    const { r, body } = await read("/api/news");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("max-age=600");
    const articles = (body.data as any).articles as any[];
    expect(articles.map((a) => a.id)).toEqual(["n1", "n2", "n3", "n4", "n5"]);
    expect(articles[0]).toMatchObject({
      headline: "Early rains reach Mashonaland East",
      url: "https://news.mukoko.com/article/n1",
      ago: "25 min ago",
    });
    const seen = await nyuchiSeen();
    expect(seen.map((x) => x.path)).toEqual(["/v1/news/articles"]);
    expect(seen[0].authorization).toBeNull();
  });

  it("/api/news signed in: exchanges for a person token with the key pair", async () => {
    await nyuchiMode("ok");
    const { body } = await read("/api/news", {
      headers: { cookie: sealedSession("Tendai") },
    });
    expect(body.status).toBe("ok");
    const seen = await nyuchiSeen();
    const ex = seen.find((x) => x.path === "/v1/auth/token")!;
    expect(ex.method).toBe("POST");
    expect(ex.grant).toBe("urn:ietf:params:oauth:grant-type:token-exchange");
    // The key pair came from the Secrets Store.
    expect(ex.clientId).toBe(CLIENT_ID);
    expect(ex.hasClientSecret).toBe(true);
    const news = seen.find((x) => x.path === "/v1/news/articles")!;
    expect(news.authorization).toBe("Bearer person-token-e2e");
  });

  it("caches the person token for the session, and varies on the cookie", async () => {
    await nyuchiMode("ok");
    const cookie = sealedSession("Tendai");
    const first = await read("/api/news", { headers: { cookie } });
    expect(first.r.headers.get("vary")).toBe("cookie");
    await read("/api/news", { headers: { cookie } });
    const paths = (await nyuchiSeen()).map((x) => x.path);
    expect(paths.filter((p) => p === "/v1/auth/token")).toHaveLength(1);
    expect(paths.filter((p) => p === "/v1/news/articles")).toHaveLength(2);
  });

  it("reads public when the person token is refused", async () => {
    await nyuchiMode("refuse");
    try {
      const { body } = await read("/api/news", {
        headers: { cookie: sealedSession("Tendai") },
      });
      expect(body.status).toBe("ok");
      const news = (await nyuchiSeen()).filter(
        (x) => x.path === "/v1/news/articles",
      );
      expect(news.map((x) => x.authorization)).toEqual([
        "Bearer person-token-e2e",
        null,
      ]);
    } finally {
      await nyuchiMode("ok");
    }
  });

  it("reads public when the exchange is over its budget, inside 10 s", async () => {
    await nyuchiMode("slowexchange");
    try {
      const started = Date.now();
      const { body } = await read("/api/news", {
        headers: { cookie: sealedSession("Tendai") },
      });
      expect(Date.now() - started).toBeLessThan(10_000);
      expect(body.status).toBe("ok");
      const news = (await nyuchiSeen()).find(
        (x) => x.path === "/v1/news/articles",
      )!;
      expect(news.authorization).toBeNull();
    } finally {
      await nyuchiMode("ok");
    }
  });

  it("ensures the person on a first sign-in, then exchanges again", async () => {
    await nyuchiMode("noperson");
    // A different session: a fresh exchange, not the cached token.
    const { body } = await read("/api/news", {
      headers: { cookie: sealedSession("First Visit") },
    });
    expect(body.status).toBe("ok");
    const paths = (await nyuchiSeen()).map((x) => x.path);
    expect(paths).toEqual([
      "/v1/auth/token",
      "/v1/identity/persons/ensure",
      "/v1/auth/token",
      "/v1/news/articles",
    ]);
    await nyuchiMode("ok");
  });

  it("falls back when the Nyuchi API fails or is slow (never 5xx)", async () => {
    for (const mode of ["fail", "slow"] as const) {
      await nyuchiMode(mode);
      try {
        const started = Date.now();
        const { r, body } = await read("/api/news");
        expect(r.status).toBe(200);
        expect(body.status).toBe("degraded");
        expect(body.reason).toBe(
          mode === "fail" ? "upstream HTTP 503" : "timeout",
        );
        expect(r.headers.get("cache-control")).toBe("private, no-store");
        expect(Date.now() - started).toBeLessThan(7_500);
      } finally {
        await nyuchiMode("ok");
      }
    }
  });

  it("never sends the BFF's calls to api.mukoko.com or an AI service", async () => {
    // Every Nyuchi call above went to the stand-in at NYUCHI_API_URL, and
    // every weather call through the binding; the Worker has no other
    // egress. The route table itself is checked in Rust (bff.rs).
    const h = await (await get(APP, "/health")).json();
    expect(Object.keys(h.bindings)).toEqual(["WEATHER_API"]);
  });
});

/** The data-field / data-list / data-item paths of one widget in a shell. */
function widgetPaths(
  html: string,
  name: string,
): { fields: string[]; lists: string[]; items: string[] } {
  const start = html.indexOf(`data-widget="${name}"`);
  expect(start, name).toBeGreaterThan(-1);
  const end = html.indexOf("</section>", start);
  const part = html.slice(start, end);
  const all = (attr: string) =>
    [...part.matchAll(new RegExp(`${attr}="([^"]+)"`, "g"))].map((m) => m[1]);
  return {
    fields: [...all("data-field"), ...all("data-when"), ...all("data-meter")],
    lists: all("data-list"),
    items: all("data-item"),
  };
}

function at(obj: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<any>((o, k) => (o == null ? undefined : o[k]), obj);
}

describe("the widgets", () => {
  const WIDGETS = [
    { name: "weather", route: `/api/weather/current?${HARARE}` },
    { name: "forecast", route: `/api/weather/forecast?${HARARE}` },
    { name: "air-quality", route: `/api/weather/air-quality?${HARARE}` },
    { name: "news", route: "/api/news" },
  ];

  for (const shell of ["/wall", "/"]) {
    it(`${shell}: every widget is a labelled section with its route and a loading state`, async () => {
      await stubMode("ok");
      await nyuchiMode("ok");
      const html = await (
        await get(APP, shell, { headers: { cookie: sealedSession("Tendai") } })
      ).text();
      noPlaceholders(html);
      for (const w of ["clock", ...WIDGETS.map((x) => x.name)]) {
        const m = new RegExp(`<section[^>]*data-widget="${w}"[^>]*>`).exec(
          html,
        );
        expect(m, w).not.toBeNull();
        const tag = m![0];
        const label = /aria-labelledby="([^"]+)"/.exec(tag)![1];
        expect(html, w).toContain(`id="${label}"`);
        if (w !== "clock") {
          expect(tag).toContain('data-state="loading"');
          expect(tag).toMatch(/data-src="\/api\//);
        }
      }
    });
  }

  for (const w of WIDGETS) {
    it(`${w.name}: reads only fields its route answers`, async () => {
      await stubMode("ok");
      await nyuchiMode("ok");
      const html = await (await get(APP, "/wall")).text();
      expect(html).toContain(
        `data-widget="${w.name}" data-src="${w.route.split("?")[0]}"`,
      );
      const { body } = await read(w.route);
      expect(body.status).toBe("ok");
      const { fields, lists, items } = widgetPaths(html, w.name);
      for (const f of fields)
        expect(at(body, f), `${w.name} ${f}`).not.toBeUndefined();
      for (const l of lists) {
        const rows = at(body, l) as Record<string, unknown>[];
        expect(Array.isArray(rows) && rows.length > 0, `${w.name} ${l}`).toBe(
          true,
        );
        for (const i of items)
          expect(rows[0][i], `${w.name} ${l}[].${i}`).not.toBeUndefined();
      }
    });
  }

  it("clock: ticks from the screen's own time, in the bundled script", async () => {
    const html = await (await get(APP, "/wall")).text();
    expect(html).toContain("data-clock");
    expect(html).toContain("data-date");
  });
});

describe("accessibility", () => {
  for (const shell of ["/", "/wall", "/nowhere"]) {
    it(`${shell}: one h1, no skipped heading levels, labelled landmarks`, async () => {
      const page = await (
        await get(APP, shell, { headers: { cookie: sealedSession("Tendai") } })
      ).text();
      expect(page).toMatch(/<html lang="en-GB"/);
      // List-item templates are inert until the script fills a copy.
      const html = page.replace(/<template>[\s\S]*?<\/template>/g, "");
      const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) =>
        Number(m[1]),
      );
      expect(levels.filter((l) => l === 1).length, shell).toBe(1);
      let prev = 0;
      for (const l of levels) {
        expect(l - prev, `${shell}: h${prev} → h${l}`).toBeLessThanOrEqual(1);
        prev = l;
      }
      expect(html).toContain("<main");
      expect(html).toContain("<header");
      // Every link has text, and every image has alt text.
      for (const [, inner] of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
        expect(inner.replace(/<[^>]+>/g, "").trim().length).toBeGreaterThan(0);
      }
      for (const [img] of html.matchAll(/<img\b[^>]*>/g))
        expect(img).toMatch(/\salt=/);
      // Decorative glyphs are hidden from assistive technology.
      for (const [svg] of html.matchAll(/<svg\b[^>]*>/g)) {
        const hidden = /aria-hidden="true"/.test(svg);
        const named = /role="img"/.test(svg);
        expect(hidden || named, svg).toBe(true);
      }
    });
  }
});
