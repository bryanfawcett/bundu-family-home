// End to end: the built Worker under `wrangler dev`, with a stand-in
// `mukoko-weather-api` (tests/stub-weather-api) behind its WEATHER_API
// service binding. Needs `npm run build` first; `npm test` does that.
//
// What it holds home.mukoko.com to (mukoko-home#30, P0):
// - health; the shells render with no placeholder left; signed out by
//   default; a sealed session shows the signed-in state, escaped;
// - sign-in redirects to WorkOS with a state cookie; a forged callback is
//   refused; sign-out is POST from this origin only;
// - the CSP allows only bundled scripts from this origin (decision H1):
//   wall mode has exactly one, from /_assets/, and nothing is inline;
// - the BFF reaches the weather backend through the binding, and falls
//   back (never 5xx) when it fails or is slow (the chaos test).
import { spawn, type ChildProcess } from "node:child_process";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

const APP_PORT = 8877;
const STUB_PORT = 8879;
const APP = `http://127.0.0.1:${APP_PORT}`;
const STUB = `http://127.0.0.1:${STUB_PORT}`;
// A fresh secret per run, as `wrangler secret put` would hold one.
const SECRET = randomBytes(32).toString("base64url");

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

async function stubMode(mode: "ok" | "fail" | "slow"): Promise<void> {
  const r = await get(STUB, `/__mode?mode=${mode}`);
  expect(r.status).toBe(200);
}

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
  await waitFor(`${STUB}/health`, 180_000);
  dev([
    "--env",
    "dev",
    "--port",
    String(APP_PORT),
    "--inspector-port",
    "9377",
    "--ip",
    "127.0.0.1",
    "--var",
    `APP_URL:${APP}`,
    "--var",
    "WORKOS_CLIENT_ID:client_e2e",
    "--var",
    `WORKOS_API_KEY:sk_test_${randomBytes(8).toString("hex")}`,
    "--var",
    `SESSION_SECRET:${SECRET}`,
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
});

/** A session cookie sealed exactly as worker/src/session.rs seals one. */
function sealedSession(name: string): string {
  const key = createHash("sha256")
    .update(Buffer.from("mukoko-home/session/v1\0"))
    .update(SECRET)
    .digest();
  const now = Math.floor(Date.now() / 1000);
  const claims = Buffer.from(
    JSON.stringify({ exp: now + 3600, sid: "session_e2e" }),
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
      api: "not configured",
      bindings: { WEATHER_API: "bound" },
    });
  });

  it("renders home signed out, with no scripts", async () => {
    const r = await get(APP, "/");
    expect(r.status).toBe(200);
    const csp = r.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(r.headers.get("cache-control")).toContain("no-store");
    const html = await r.text();
    noPlaceholders(html);
    expect(html).toContain('data-auth="out"');
    expect(html).toContain("/sign-in?return_to=%2F");
    expect(html).not.toContain("<script");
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
    expect(html).toContain('data-status-url="/api/status"');
    const scripts = onlyBundledScripts(html);
    expect(scripts).toHaveLength(1);
    const js = await get(APP, scripts[0]);
    expect(js.status).toBe(200);
    expect(js.headers.get("content-type")).toContain("javascript");
    expect(await js.text()).toContain("wakeLock");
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
