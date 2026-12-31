// End to end: the built Worker under `wrangler dev`, with a stand-in
// `mukoko-weather-api` (tests/stub-weather-api) behind its WEATHER_API
// service binding, and a stand-in Nyuchi API (tests/stub-nyuchi-api) at
// NYUCHI_API_URL. Its secrets come from a LOCAL Secrets Store, seeded here
// with fresh random values, exactly as the Worker reads the account's
// store in production. Needs `npm run build` first; `npm test` does that.
//
// What it holds home.mukoko.com to (mukoko-home#30, P0 to P2):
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
// - the pages' heading structure and labels (the a11y checks);
// - P2: /signage (the wall) and /dashboard (the app shell) render; /wall
//   moves to /signage; the location, place search and market routes reach
//   their backends and fall back; and, in a real browser, the clock fits
//   its column, nothing scrolls sideways, no style is inline and the CSP
//   reports nothing (the layout checks).
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { chromium, type Browser } from "playwright-core";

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
  mode:
    | "ok"
    | "fail"
    | "slow"
    | "noperson"
    | "refuse"
    | "slowexchange"
    | "nomarkets",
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
    "dist/tpl/signage.html",
    "dist/tpl/dashboard.html",
    "dist/tpl/portfolio.html",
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
        // Base64url values may begin with "-"; keep them out of option parsing.
        `--value=${value}`,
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

/**
 * Every <script> is an external, bundled file from this origin (decision
 * H1). Returns their paths: the page's own island, and any script a design
 * system component bundles (AppShell's collapse toggle, Label's guard).
 */
function onlyBundledScripts(html: string): string[] {
  const tags = [
    ...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi),
  ];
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

  it("renders home signed out, with no script at all", async () => {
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
    expect(html).toContain('href="/signage"');
    expect(onlyBundledScripts(html)).toHaveLength(0);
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

  it("renders the signage, signed out, with one island script of its own", async () => {
    const r = await get(APP, "/signage");
    expect(r.status).toBe(200);
    const policy = r.headers.get("permissions-policy") ?? "";
    expect(policy).toContain("screen-wake-lock=(self)");
    // The wall asks this browser where it is, and may go fullscreen.
    expect(policy).toContain("geolocation=(self)");
    expect(policy).toContain("fullscreen=(self)");
    expect(policy).toContain("camera=()");
    const csp = r.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toContain("unsafe-inline");
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="out"');
    expect(html).toContain('data-refresh-seconds="300"');
    expect(html).toContain("data-signage");
    expect(html).toContain("<dialog");
    // No placeholder box on the wall: calendar and photos are one quiet
    // line in settings until they are connected.
    expect(html).not.toContain("will appear here");
    expect(html).not.toContain("reserved-slot");
    expect(html).toContain("Calendar and photos come to the wall once");
    // The sky plate, night mode and the burn-in shift hooks.
    for (const hook of [
      'data-sky="',
      'data-night="false"',
      'data-shift="0"',
      "sky-backdrop",
    ]) {
      expect(html, hook).toContain(hook);
    }
    const scripts = onlyBundledScripts(html);
    const own = scripts.filter((s) => s.includes("signage"));
    expect(own).toHaveLength(1);
    const js = await get(APP, own[0]);
    expect(js.status).toBe(200);
    expect(js.headers.get("content-type")).toContain("javascript");
    let code = await js.text();
    for (const [, dep] of code.matchAll(
      /(?:from|import)\s*"\.\/([^"]+\.js)"/g,
    )) {
      code += await (await get(APP, `/_assets/${dep}`)).text();
    }
    for (const want of [
      "wakeLock",
      "requestFullscreen",
      "geolocation",
      "/api/location",
      "/api/places/search",
    ]) {
      expect(code, want).toContain(want);
    }
    // The browser talks to this app's BFF only: no geocoder, no provider.
    for (const never of ["nominatim", "yahoo", "frankfurter", "polygon"]) {
      expect(code.toLowerCase(), never).not.toContain(never);
    }
  });

  it("moves P1's /wall to /signage, keeping the query", async () => {
    const r = await get(APP, "/wall?x=1");
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("/signage?x=1");
    expect((await get(APP, "/wall")).headers.get("location")).toBe("/signage");
  });

  it("renders the dashboard signed out: the shell and a clear way in", async () => {
    const r = await get(APP, "/dashboard");
    expect(r.status).toBe(200);
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="out"');
    expect(html).toContain('data-slot="app-shell"');
    expect(html).toContain("Sign in to see your household");
    expect(html).toContain("/sign-in?return_to=%2Fdashboard");
    const scripts = onlyBundledScripts(html);
    expect(scripts.filter((s) => s.includes("dashboard"))).toHaveLength(1);
  });

  it("renders the dashboard signed in, escaped, with the portfolio's honest state", async () => {
    const r = await get(APP, "/dashboard", {
      headers: { cookie: sealedSession("<b>Tendai</b> Moyo") },
    });
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="in"');
    expect(html).toContain("Mhoro, &lt;b&gt;Tendai&lt;/b&gt; Moyo");
    expect(html).not.toContain("<b>Tendai</b>");
    expect(html).toContain('data-widgets="dashboard"');
    expect(html).toContain("Portfolio is moving to the new platform");
    // The nav marks the current page.
    expect(html).toMatch(/href="\/dashboard"[^>]*aria-current="page"/);
    // The overview's weather is one compact summary leading to its page.
    expect(html).toContain('href="/dashboard/weather"');
    expect(html).not.toContain('data-widget="hourly"');
    const w = await (
      await get(APP, "/dashboard/weather", {
        headers: { cookie: sealedSession("Tendai") },
      })
    ).text();
    noPlaceholders(w);
    expect(w).toMatch(/href="\/dashboard\/weather"[^>]*aria-current="page"/);
    for (const name of [
      "weather",
      "hourly",
      "forecast",
      "air-quality",
      "sun",
    ]) {
      expect(w, name).toContain(`data-widget="${name}"`);
    }
    expect(w).toContain("dialog");
    expect(w).toContain("data-weather-link");
    const p = await (
      await get(APP, "/dashboard/portfolio", {
        headers: { cookie: sealedSession("Tendai") },
      })
    ).text();
    noPlaceholders(p);
    expect(p).toContain("Portfolio is moving to the new platform");
    expect(p).not.toMatch(/data-src="\/api\/portfolio/);
  });

  it("starts sign-in at WorkOS with a state cookie", async () => {
    const r = await get(APP, "/sign-in?return_to=%2Fsignage");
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
    expect(d.next_hours.length).toBe(8);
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
    expect(articles.map((a) => a.id)).toEqual([
      "n1",
      "n2",
      "n3",
      "n4",
      "n5",
      "n6",
    ]);
    // The signage's rotation (`?regions=1`, a wider read): by each
    // article's country, up to five each.
    const wide = await read("/api/news?regions=1");
    expect(wide.body.status).toBe("ok");
    const regions = (wide.body.data as any).regions as any[];
    expect(regions.map((x) => [x.code, x.label, x.articles.length])).toEqual([
      ["ZW", "Zimbabwe", 5],
      ["US", "United States", 3],
      ["SG", "Singapore", 3],
    ]);
    expect(regions[2].articles[0]).toMatchObject({
      headline: "MRT line extension opens to commuters",
      source: "The Straits Times",
    });
    expect(articles[0]).toMatchObject({
      headline: "Early rains reach Mashonaland East",
      url: "https://news.mukoko.com/article/n1",
      ago: "25 min ago",
    });
    const seen = await nyuchiSeen();
    // The plain read and the signage's wider one: both public.
    expect(seen.map((x) => x.path)).toEqual([
      "/v1/news/articles",
      "/v1/news/articles",
    ]);
    expect(seen.map((x) => x.authorization)).toEqual([null, null]);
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

describe("the BFF's P2 routes: location, places, markets", () => {
  it("/api/location with no point: the request's own (request.cf) or Harare", async () => {
    const { r, body } = await read("/api/location");
    expect(r.status).toBe(200);
    expect(body.status).toBe("ok");
    const data = body.data as any;
    expect(["request", "default"]).toContain(data.source);
    // The default is flagged, so the screen shows it and never keeps it.
    expect(data.default).toBe(data.source === "default");
    if (data.default) expect(data.name).toBe("Harare");
    expect(typeof (body.location as any).lat).toBe("number");
  });

  it("/api/location with the browser's point: named through WEATHER_API", async () => {
    await stubMode("ok");
    const { r, body } = await read("/api/location?lat=-17.7512&lon=31.0921");
    expect(r.status).toBe(200);
    expect(body.data).toMatchObject({
      name: "Borrowdale",
      country: "ZW",
      source: "query",
      default: false,
      weather_url: "https://weather.mukoko.com/borrowdale",
    });
    const last = await (await get(STUB, "/__last")).json();
    expect(last.path).toBe("/v1/geo");
    expect(last.query).toBe("?lat=-17.75&lon=31.09");
    expect((await get(APP, "/api/location?lat=99&lon=0")).status).toBe(400);
  });

  it("/api/weather/hourly: the next 24 hours, and the forecast takes ?days=", async () => {
    await stubMode("ok");
    const { r, body } = await read(`/api/weather/hourly?${HARARE}`);
    expect(r.status).toBe(200);
    expect(body.widget).toBe("hourly");
    expect(((body.data as any).hours as any[]).length).toBe(24);
    const last = await (await get(STUB, "/__last")).json();
    expect(last.path).toBe("/v1/weather");
    const week = await read(`/api/weather/forecast?${HARARE}&days=7`);
    expect(((week.body.data as any).days as any[]).length).toBe(7);
    const day = ((week.body.data as any).days as any[])[0];
    expect(day.range_from).toBeGreaterThanOrEqual(1);
    expect(day.range_to).toBeGreaterThan(day.range_from);
    expect(
      (await get(APP, `/api/weather/forecast?${HARARE}&days=9`)).status,
    ).toBe(400);
    // The current answer carries the wall's eight hours and its sky.
    const now = await read(`/api/weather/current?${HARARE}`);
    expect(((now.body.data as any).next_hours as any[]).length).toBe(8);
    expect((now.body.data as any).sky).toBe("clear-day");
  });

  it("/api/places/search: places to choose, through WEATHER_API", async () => {
    await stubMode("ok");
    const { r, body } = await read("/api/places/search?q=bula");
    expect(r.status).toBe(200);
    expect((body.data as any).places).toEqual([
      {
        name: "Bulawayo",
        province: "Bulawayo",
        country: "ZW",
        weather_url: "https://weather.mukoko.com/bulawayo",
        lat: -20.15,
        lon: 28.58,
      },
    ]);
    const last = await (await get(STUB, "/__last")).json();
    expect(last.path).toBe("/v1/search");
    expect((await get(APP, "/api/places/search?q=a")).status).toBe(400);
    expect((await get(APP, "/api/places/search")).status).toBe(400);
  });

  it("/api/markets/quotes: the Nyuchi API, in the screen's currency, no key in the browser", async () => {
    await nyuchiMode("ok");
    const { r, body } = await read("/api/markets/quotes?currency=SGD");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("max-age=300");
    const items = (body.data as any).items as any[];
    expect(items.map((i) => i.symbol)).toEqual([
      "AAPL",
      "MSFT",
      "GOOG",
      "AMZN",
      "TSLA",
    ]);
    expect(items[0]).toMatchObject({
      currency: "SGD",
      price_text: "SGD 301.16",
      change: { direction: "up", text: "+1.2%", spoken: "up 1.2%" },
    });
    const seen = await nyuchiSeen();
    expect(seen.map((x) => x.path)).toEqual(["/v1/markets/quotes"]);
    expect((seen[0] as any).query).toBe(
      "?symbols=AAPL,MSFT,GOOG,AMZN,TSLA&currency=SGD",
    );
    expect(seen[0].authorization).toBeNull();
    // A chosen place's country sets the currency when none is picked.
    await nyuchiMode("ok");
    await read("/api/markets/quotes?country=ZA");
    expect(((await nyuchiSeen())[0] as any).query).toContain("currency=ZAR");
    for (const bad of ["currency=S%24", "symbols=%3Cscript%3E"]) {
      expect((await get(APP, `/api/markets/quotes?${bad}`)).status).toBe(400);
    }
  });

  it("/api/markets/rates: rates, gold and silver from the Nyuchi API", async () => {
    await nyuchiMode("ok");
    const { body } = await read("/api/markets/rates");
    const items = (body.data as any).items as any[];
    expect(items.map((i) => [i.label, i.value_text])).toEqual([
      ["USD/SGD", "1.2903"],
      ["USD/CNY", "7.1012"],
      ["USD/ZWG", "26.81"],
      ["Gold", "USD 2,410 /oz"],
      ["Silver", "USD 30.03 /oz"],
    ]);
    const seen = await nyuchiSeen();
    expect((seen[0] as any).query).toBe(
      "?base=USD&symbols=SGD,CNY,ZWG,XAU,XAG",
    );
  });

  it("markets fall back while the market data service does not exist (G5)", async () => {
    for (const mode of ["nomarkets", "fail", "slow"] as const) {
      await nyuchiMode(mode);
      try {
        for (const path of ["/api/markets/quotes", "/api/markets/rates"]) {
          const started = Date.now();
          const { r, body } = await read(path);
          expect(r.status, `${mode} ${path}`).toBe(200);
          expect(body.status).toBe("degraded");
          expect(body.reason).toBe(
            {
              nomarkets: "upstream HTTP 404",
              fail: "upstream HTTP 503",
              slow: "timeout",
            }[mode],
          );
          expect(r.headers.get("cache-control")).toBe("private, no-store");
          expect(Date.now() - started).toBeLessThan(7_500);
        }
      } finally {
        await nyuchiMode("ok");
      }
    }
  });

  it("place search and naming fall back when the weather backend fails", async () => {
    await stubMode("fail");
    try {
      for (const path of [
        "/api/places/search?q=Harare",
        "/api/location?lat=1&lon=2",
      ]) {
        const { r, body } = await read(path);
        expect(r.status, path).toBe(200);
        expect(body.status, path).toBe("degraded");
      }
    } finally {
      await stubMode("ok");
    }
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
    { name: "news", route: "/api/news?regions=1" },
    { name: "markets", route: "/api/markets/quotes" },
    { name: "rates", route: "/api/markets/rates" },
    { name: "hours", route: `/api/weather/current?${HARARE}` },
    { name: "hourly", route: `/api/weather/hourly?${HARARE}` },
    { name: "sun", route: `/api/weather/current?${HARARE}` },
  ];
  const SHELLS: Record<string, string[]> = {
    "/signage": [
      "weather",
      "hours",
      "forecast",
      "air-quality",
      "news",
      "markets",
      "rates",
    ],
    "/dashboard": ["weather", "news", "markets", "rates"],
    "/dashboard/weather": [
      "weather",
      "hourly",
      "forecast",
      "air-quality",
      "sun",
    ],
  };
  const page = async (shell: string) =>
    (
      await get(APP, shell, { headers: { cookie: sealedSession("Tendai") } })
    ).text();

  for (const [shell, names] of Object.entries(SHELLS)) {
    it(`${shell}: every widget is a labelled section with its route and a loading state`, async () => {
      await stubMode("ok");
      await nyuchiMode("ok");
      const html = await page(shell);
      noPlaceholders(html);
      for (const w of names) {
        const m = new RegExp(`<section[^>]*data-widget="${w}"[^>]*>`).exec(
          html,
        );
        expect(m, `${shell} ${w}`).not.toBeNull();
        const tag = m![0];
        const label = /aria-labelledby="([^"]+)"/.exec(tag)![1];
        expect(html, w).toContain(`id="${label}"`);
        expect(tag).toContain('data-state="loading"');
        expect(tag).toMatch(/data-src="\/api\//);
      }
    });

    for (const w of WIDGETS.filter((x) => names.includes(x.name))) {
      it(`${shell} ${w.name}: reads only fields its route answers`, async () => {
        await stubMode("ok");
        await nyuchiMode("ok");
        const html = await page(shell);
        expect(html).toMatch(
          new RegExp(
            `data-widget="${w.name}" data-src="${w.route.split("?")[0]}["?]`,
          ),
        );
        const { body } = await read(w.route);
        expect(body.status).toBe("ok");
        const { fields, lists, items } = widgetPaths(html, w.name);
        for (const f of fields)
          expect(at(body, f), `${w.name} ${f}`).not.toBeUndefined();
        // The signage's news fills its list from each region's articles.
        const rowsAt =
          w.name === "news" && lists.length === 0
            ? ["data.regions.0.articles"]
            : lists;
        for (const l of rowsAt) {
          const rows = at(body, l) as Record<string, unknown>[];
          expect(Array.isArray(rows) && rows.length > 0, `${w.name} ${l}`).toBe(
            true,
          );
          for (const i of items)
            expect(at(rows[0], i), `${w.name} ${l}[].${i}`).not.toBeUndefined();
        }
      });
    }
  }

  it("signage: the clock, the region label and the settings are there", async () => {
    const html = await page("/signage");
    for (const hook of [
      "data-clock-hm",
      "data-clock-ampm",
      "data-date",
      "data-region-label",
      "data-region-code",
      "data-place-name",
      "data-settings",
      'name="clock"',
      'name="currency"',
      "data-place-search",
      "data-fullscreen",
    ]) {
      expect(html, hook).toContain(hook);
    }
  });
});

describe("accessibility", () => {
  for (const shell of [
    "/",
    "/signage",
    "/dashboard",
    "/dashboard/portfolio",
    "/dashboard/weather",
    "/nowhere",
  ]) {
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
      // A wall is ambient: no header, but one labelled <main>.
      if (shell !== "/signage") expect(html).toContain("<header");
      // Every link has text, and every image has alt text.
      // The text between the tags, read by splitting on them (not by
      // stripping them out of a string, which is not a sanitiser).
      for (const [, inner] of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
        const text = inner
          .split(/<[^>]*>/)
          .join("")
          .trim();
        expect(text.length).toBeGreaterThan(0);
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

/**
 * The layout checks, in a real browser (Chromium through playwright-core;
 * CI installs it, a local run without one skips with a note). On the wall's
 * screens and the dashboard's, signed in: nothing scrolls sideways, no
 * element carries an inline style, the page reports no CSP violation, and
 * the clock's widest time ("12:59 PM") fits its column with room to spare.
 */
describe("layout, in a browser", () => {
  let browser: Browser | null = null;
  beforeAll(async () => {
    try {
      browser = await chromium.launch();
    } catch (e) {
      if (process.env.CI) throw e;
      console.warn(`layout checks skipped: no browser (${String(e)})`);
    }
  });
  afterAll(async () => {
    await browser?.close();
  });

  const SCREENS: [string, number, number, number][] = [
    ["1080p TV", 1920, 1080, 1],
    ["4K TV", 3840, 2160, 1],
    ["4K TV at 2x", 1920, 1080, 2],
    ["720p TV", 1280, 720, 1],
    ["portrait tablet", 1024, 1366, 1],
    ["laptop", 1440, 900, 1],
  ];

  async function open(
    path: string,
    width: number,
    height: number,
    dpr: number,
    at?: Date,
  ) {
    const ctx = await browser!.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      geolocation: { latitude: -17.83, longitude: 31.05 },
      permissions: ["geolocation"],
      extraHTTPHeaders: { cookie: sealedSession("Tendai Moyo") },
    });
    const page = await ctx.newPage();
    if (at) await page.clock.setFixedTime(at);
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
    });
    await page.goto(APP + path, { waitUntil: "networkidle" });
    await page.waitForFunction(() =>
      [...document.querySelectorAll<HTMLElement>("[data-widget][data-src]")]
        .filter((s) => s.offsetParent !== null)
        .every((s) => s.dataset.state !== "loading"),
    );
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const t = document.querySelector<HTMLElement>(".wall-clock-time time");
      const col = document.querySelector<HTMLElement>(".wall-clock");
      return {
        sideways: de.scrollWidth - de.clientWidth,
        down: de.scrollHeight - de.clientHeight,
        inline: document.querySelectorAll("[style]").length,
        clock: t ? t.getBoundingClientRect().width : 0,
        column: col ? col.clientWidth : 0,
        clockText: t?.textContent ?? "",
        clockLines:
          t && t.getClientRects().length > 0
            ? Math.round(
                t.getBoundingClientRect().height /
                  parseFloat(getComputedStyle(t).lineHeight || "1"),
              )
            : 0,
      };
    });
    return { ctx, page, m, violations };
  }

  for (const [name, w, h, dpr] of SCREENS) {
    it(`/signage on a ${name} (${w}×${h}@${dpr}x): fits, the clock too`, async () => {
      if (!browser) return;
      // 12:59 PM in the browser's zone: the widest the 12-hour clock gets.
      const at = new Date();
      at.setHours(12, 59, 0, 0);
      const { ctx, m, violations } = await open("/signage", w, h, dpr, at);
      try {
        expect(m.sideways, "horizontal overflow").toBe(0);
        expect(m.down, "a wall never scrolls").toBe(0);
        expect(m.inline, "inline styles").toBe(0);
        expect(violations).toEqual([]);
        expect(m.clockText).toBe("12:59PM");
        expect(m.clockLines).toBe(1);
        expect(m.clock, "the clock fits its column").toBeLessThanOrEqual(
          m.column * 0.95,
        );
      } finally {
        await ctx.close();
      }
    });
  }

  for (const [path, w, h] of [
    ["/dashboard", 1440, 900],
    ["/dashboard", 393, 852],
    ["/dashboard/weather", 1440, 900],
    ["/dashboard/weather", 393, 852],
  ] as const) {
    it(`${path} at ${w}×${h}: no sideways scroll, no inline style, CSP quiet`, async () => {
      if (!browser) return;
      const { ctx, m, violations } = await open(path, w, h, 1);
      try {
        expect(m.sideways).toBe(0);
        expect(m.inline).toBe(0);
        expect(violations).toEqual([]);
      } finally {
        await ctx.close();
      }
    });
  }

  it("/dashboard/weather: the mukoko weather link shows for the place, Change place opens the dialog", async () => {
    if (!browser) return;
    const { ctx, page } = await open("/dashboard/weather", 1440, 900, 1);
    try {
      const link = page.locator("a[data-weather-link]");
      await expect.poll(() => link.isVisible()).toBe(true);
      expect(await link.getAttribute("href")).toMatch(
        /^https:\/\/weather\.mukoko\.com\/[a-z0-9-]+$/,
      );
      await page.click("button[data-open-places]");
      const dialog = page.locator("dialog[data-places]");
      await expect
        .poll(() => dialog.evaluate((d: HTMLDialogElement) => d.open))
        .toBe(true);
    } finally {
      await ctx.close();
    }
  });

  it("/signage: S opens the settings, a place chosen there is kept, Escape closes", async () => {
    if (!browser) return;
    const { ctx, page } = await open("/signage", 1920, 1080, 1);
    try {
      await page.keyboard.press("s");
      const dialog = page.locator("dialog[data-settings]");
      await expect
        .poll(() => dialog.evaluate((d: HTMLDialogElement) => d.open))
        .toBe(true);
      await page.fill("#place-q", "Bula");
      await page.click("[data-place-search]");
      await page.locator("[data-place-results] li button").first().click();
      await expect
        .poll(() => page.locator("[data-place-name]").textContent())
        .toBe("Bulawayo");
      const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("mukoko-home:signage:v1") ?? "{}"),
      );
      expect(saved.location).toMatchObject({
        name: "Bulawayo",
        source: "manual",
        lat: -20.15,
      });
      await page.keyboard.press("Escape");
      expect(await dialog.evaluate((d: HTMLDialogElement) => d.open)).toBe(
        false,
      );
    } finally {
      await ctx.close();
    }
  });

  it("/signage: a detected location is never kept", async () => {
    if (!browser) return;
    const { ctx, page } = await open("/signage", 1920, 1080, 1);
    try {
      await expect
        .poll(() => page.locator("[data-place-name]").textContent())
        .toBe("Harare");
      const saved = await page.evaluate(() =>
        localStorage.getItem("mukoko-home:signage:v1"),
      );
      expect(saved === null || JSON.parse(saved).location == null).toBe(true);
    } finally {
      await ctx.close();
    }
  });
});

describe("the wall's night and burn-in, in a browser", () => {
  let browser: Browser | null = null;
  beforeAll(async () => {
    try {
      browser = await chromium.launch();
    } catch (e) {
      if (process.env.CI) throw e;
    }
  });
  afterAll(async () => {
    await browser?.close();
  });

  async function wall(settings: object, at?: Date) {
    const ctx = await browser!.newContext({
      viewport: { width: 1920, height: 1080 },
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    await ctx.addInitScript((s) => {
      localStorage.setItem("mukoko-home:signage:v1", JSON.stringify(s));
    }, settings);
    const page = await ctx.newPage();
    if (at) await page.clock.setFixedTime(at);
    await page.goto(`${APP}/signage`, { waitUntil: "networkidle" });
    return { ctx, page };
  }

  it("night mode on its schedule: dark and warm, whatever the room's theme", async () => {
    if (!browser) return;
    // 21:30Z is 23:30 in Harare (UTC+2), the chosen place: night is read
    // on the location's clock.
    const late = new Date();
    late.setUTCHours(21, 30, 0, 0);
    const harare = {
      lat: -17.83,
      lon: 31.05,
      name: "Harare",
      country: "ZW",
      source: "manual",
    };
    const { ctx, page } = await wall(
      { night: "schedule", location: harare },
      late,
    );
    try {
      await expect
        .poll(() => page.locator("[data-signage]").getAttribute("data-night"))
        .toBe("true");
      const look = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        fg: getComputedStyle(document.querySelector(".wall-clock-time")!).color,
        kalahari: getComputedStyle(document.documentElement)
          .getPropertyValue("--color-kalahari")
          .trim(),
      }));
      expect(look.theme).toBe("dark");
      expect(look.kalahari).toBe("#e8d9b5");
      expect(look.fg).toBe("rgb(232, 217, 181)");
    } finally {
      await ctx.close();
    }
  });

  it("night mode off stays day at midnight", async () => {
    if (!browser) return;
    const midnight = new Date();
    midnight.setHours(0, 30, 0, 0);
    const { ctx, page } = await wall({ night: "off" }, midnight);
    try {
      await page.waitForTimeout(500);
      expect(
        await page.locator("[data-signage]").getAttribute("data-night"),
      ).toBe("false");
    } finally {
      await ctx.close();
    }
  });

  it("the burn-in shift keeps the frame within a few px, in every position", async () => {
    if (!browser) return;
    const { ctx, page } = await wall({});
    try {
      for (let i = 0; i < 9; i++) {
        const t = await page.evaluate((n) => {
          const root = document.querySelector<HTMLElement>("[data-signage]")!;
          root.dataset.shift = String(n);
          const f = document.querySelector<HTMLElement>(".signage-frame")!;
          f.style.transition = "none";
          return getComputedStyle(f).translate;
        }, i);
        const [x = 0, y = 0] = (t === "none" ? "0px 0px" : t)
          .split(" ")
          .map((v) => Number.parseFloat(v));
        expect(Math.abs(x), `shift ${i}`).toBeLessThanOrEqual(4);
        expect(Math.abs(y), `shift ${i}`).toBeLessThanOrEqual(4);
      }
    } finally {
      await ctx.close();
    }
  });
});
