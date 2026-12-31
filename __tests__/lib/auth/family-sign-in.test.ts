/** @jest-environment node */
import { env } from "cloudflare:workers";
import { createHash } from "node:crypto";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { NextRequest, type NextResponse } from "next/server";
import { POST as finishInApp } from "@/app/api/auth/app/route";
import { GET as callback } from "@/app/api/auth/callback/route";
import { POST as poll } from "@/app/api/auth/device/poll/route";
import { POST as start } from "@/app/api/auth/device/route";
import { GET as login } from "@/app/api/auth/login/route";
import { POST as signOut } from "@/app/api/auth/sign-out/route";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import { proxy } from "@/proxy";
import { withSignIn } from "@/lib/auth/with-sign-in";
import { app, resetServersApi } from "../../servers-api";

const CLIENT = "client_family_app";
const ISSUER = "https://api.workos.com/user_management/client_default";
const FAMILY_A = "org_family_a";
const FAMILY_B = "org_family_b";
const NEW_FAMILY = "org_new_family";

type Keys = Awaited<ReturnType<typeof generateKeyPair>>;
let keys: Keys;
let otherKeys: Keys;
let jwks: unknown;

/** Which organizations each refresh token's user belongs to. */
let memberships: Record<string, string[]>;
/** The next answer to a device-code check. */
let deviceAnswer: { status: number; body: unknown };
let workosDown: boolean;
let refreshCalls: URLSearchParams[];
/** The verifier each sign-in code was started with, and whose it is. */
let codes: Record<string, { challenge: string; organizationId?: string }>;

async function token(
  organizationId: string | undefined,
  overrides: {
    signer?: Keys;
    clientId?: string;
    issuer?: string;
    expires?: string;
    claims?: Record<string, unknown>;
  } = {},
) {
  return new SignJWT({
    client_id: overrides.clientId ?? CLIENT,
    ...(organizationId && { org_id: organizationId }),
    ...overrides.claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setSubject("user_1")
    .setIssuer(overrides.issuer ?? ISSUER)
    .setIssuedAt()
    .setExpirationTime(overrides.expires ?? "5m")
    .sign((overrides.signer ?? keys).privateKey);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

async function workos(input: RequestInfo | URL, init?: RequestInit) {
  const url = String(input instanceof Request ? input.url : input);
  if (workosDown) return json({}, 503);
  if (url.endsWith("/.well-known/openid-configuration")) {
    return json({
      issuer: ISSUER,
      jwks_uri: "https://api.workos.com/sso/jwks/client_default",
    });
  }
  if (url.includes("/sso/jwks/")) return json(jwks);
  if (url.endsWith("/authorize/device")) {
    return json({
      device_code: "secret-device-code",
      user_code: "ABCD-EFGH",
      verification_uri: "https://sign-in.example/device",
      verification_uri_complete:
        "https://sign-in.example/device?user_code=ABCD-EFGH",
      expires_in: 300,
      interval: 5,
    });
  }
  const form = new URLSearchParams(init?.body as URLSearchParams);
  if (form.get("grant_type") === "authorization_code") {
    const started = codes[form.get("code") ?? ""];
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    if (started?.challenge !== challenge) {
      return json({ error: "invalid_grant" }, 400);
    }
    return json({
      access_token: await token(started.organizationId, {
        claims: { sid: "session_1" },
      }),
      refresh_token: "refresh-web",
    });
  }
  if (form.get("grant_type") !== "refresh_token") {
    return json(deviceAnswer.body, deviceAnswer.status);
  }
  refreshCalls.push(form);
  const refreshToken = form.get("refresh_token") ?? "";
  const member = memberships[refreshToken];
  const wanted = form.get("organization_id") ?? member?.[0];
  if (!member || !wanted || !member.includes(wanted)) {
    return json({ error: "invalid_grant" }, 400);
  }
  return json({
    access_token: await token(wanted),
    refresh_token: refreshToken,
  });
}

function request(path: string, cookies: Record<string, string> = {}) {
  return new NextRequest(`https://home.example${path}`, {
    headers: {
      cookie: Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    },
  });
}

const visit = async (accessToken: string, path = "/signage") =>
  proxy(request(path, { family_access: accessToken }));

const isLetIn = (response: Response) =>
  response.headers.get("x-middleware-next") === "1";

const realFetch = global.fetch;

beforeAll(async () => {
  keys = await generateKeyPair("RS256", { extractable: true });
  otherKeys = await generateKeyPair("RS256", { extractable: true });
  jwks = {
    keys: [{ ...(await exportJWK(keys.publicKey)), kid: "k1", alg: "RS256" }],
  };
});

beforeEach(() => {
  process.env.WORKOS_CLIENT_ID = CLIENT;
  memberships = {};
  refreshCalls = [];
  codes = {};
  workosDown = false;
  // Asking for a name is not what these are about: the API answers no one.
  app.refused = true;
  deviceAnswer = { status: 400, body: { error: "authorization_pending" } };
  global.fetch = jest.fn(workos) as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  delete process.env.WORKOS_CLIENT_ID;
});

describe("getting past the front door", () => {
  it("sends a device with no sign-in to the sign-in screen", async () => {
    const response = await proxy(request("/signage?x=1"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://home.example/sign-in?from=%2Fsignage%3Fx%3D1",
    );
  });

  it("answers data requests with 401 instead of a redirect", async () => {
    const response = await proxy(request("/api/signage/news"));
    expect(response.status).toBe(401);
  });

  it("opens for any family selected through this app", async () => {
    expect(isLetIn(await visit(await token(FAMILY_A)))).toBe(true);
    expect(isLetIn(await visit(await token(FAMILY_B)))).toBe(true);
  });

  it.each([
    ["an account in no organization", () => token(undefined)],
    ["an empty organization", () => token("", { claims: { org_id: " " } })],
    [
      "a sign-in meant for another app",
      () => token(FAMILY_A, { clientId: "client_other_app" }),
    ],
    [
      "another issuer",
      () => token(FAMILY_A, { issuer: "https://evil.example" }),
    ],
    ["a forged signature", () => token(FAMILY_A, { signer: otherKeys })],
    ["an expired sign-in", () => token(FAMILY_A, { expires: "-1m" })],
    ["nonsense", async () => "not-a-token"],
  ])("stays shut for %s", async (_name, make) => {
    const response = await visit(await make());
    expect(isLetIn(response)).toBe(false);
    expect(response.status).toBe(307);
  });

  it("can't be moved to another family by editing the token", async () => {
    const [header, , signature] = (await token(FAMILY_A)).split(".");
    const [, otherPayload] = (await token(FAMILY_B)).split(".");
    const response = await visit([header, otherPayload, signature].join("."));
    expect(isLetIn(response)).toBe(false);
  });

  it("scopes each request only to its verified family, ignoring a requested family", async () => {
    const handler = withSignIn(async (_request, { session }) =>
      Response.json(session),
    );
    for (const family of [FAMILY_A, FAMILY_B]) {
      const response = await handler(
        request("/api/family?organization_id=org_other", {
          family_access: await token(family),
        }),
        undefined,
      );
      expect(await response.json()).toMatchObject({
        organizationId: family,
        isGuardian: false,
      });
    }
  });

  it("opens a newly added family without changing deployment configuration", async () => {
    expect(getAuthConfig()).toEqual({ clientId: CLIENT });
    expect(isLetIn(await visit(await token(NEW_FAMILY)))).toBe(true);
  });

  it.each([
    [{ role: "guardian" }, true],
    [{ role: "member", roles: ["member", "guardian"] }, true],
    [{ role: "admin" }, false],
    [{}, false],
  ])(
    "knows a parent by WorkOS's Guardian role: %j",
    async (claims, expected) => {
      const session = await verifyAccessToken(
        getAuthConfig()!,
        await token(FAMILY_A, { claims }),
      );
      expect(session?.isGuardian).toBe(expected);
    },
  );

  it.each(["WORKOS_CLIENT_ID"])(
    "stays shut for everyone without %s",
    async (name) => {
      const accessToken = await token(FAMILY_A);
      delete process.env[name];
      expect(isLetIn(await visit(accessToken))).toBe(false);
    },
  );

  it("welcomes a visitor at the home address, and nobody who is signed in", async () => {
    expect(isLetIn(await proxy(request("/")))).toBe(true);
    const response = await visit(await token(FAMILY_A), "/");
    expect(response.headers.get("location")).toBe(
      "https://home.example/signage",
    );
  });

  it("keeps a sign-in that is renewed at the home address", async () => {
    memberships = { "refresh-a": [FAMILY_A] };
    const response = await proxy(request("/", { family_refresh: "refresh-a" }));
    expect(response.headers.get("location")).toBe(
      "https://home.example/signage",
    );
    expect(response.cookies.get("family_access")?.httpOnly).toBe(true);
  });

  it("takes a TV at the home address straight to signing in", async () => {
    const tv = request("/");
    tv.headers.set("user-agent", "Mozilla/5.0 (Web0S; Linux/SmartTV)");
    const response = await proxy(tv);
    expect(response.headers.get("location")).toBe(
      "https://home.example/sign-in",
    );
  });

  it("opens the paintings behind signing in, and no family's themes", async () => {
    const opens = async (path: string) => isLetIn(await proxy(request(path)));
    expect(await opens("/themes/new-year/dusk/sky.webp")).toBe(true);
    expect(await opens("/themes/african-christmas/day/sky.webp")).toBe(true);
    expect(await opens("/themes")).toBe(false);
    expect(await opens("/api/themes/pictures/1/sky.webp")).toBe(false);
  });

  it("leaves the sign-in and store pages open", async () => {
    for (const path of ["/sign-in", "/privacy", "/api/auth/device"]) {
      expect(isLetIn(await proxy(request(path)))).toBe(true);
    }
    expect(isLetIn(await proxy(request("/sign-in-other")))).toBe(false);
  });
});

describe("staying signed in", () => {
  it("renews an expired sign-in for the same family", async () => {
    memberships = { "refresh-a": [FAMILY_A] };
    const response = await proxy(
      request("/signage", {
        family_access: await token(FAMILY_A, { expires: "-1m" }),
        family_refresh: "refresh-a",
      }),
    );
    expect(isLetIn(response)).toBe(true);
    const renewed = response.cookies.get("family_access");
    expect(renewed?.httpOnly).toBe(true);
    const [, payload] = renewed!.value.split(".");
    expect(JSON.parse(atob(payload)).org_id).toBe(FAMILY_A);
  });

  it("renews once when several requests arrive together", async () => {
    memberships = { "refresh-a": [FAMILY_A] };
    const responses = await Promise.all(
      ["news", "rates", "stocks"].map((name) =>
        proxy(request(`/api/signage/${name}`, { family_refresh: "refresh-a" })),
      ),
    );
    expect(responses.every(isLetIn)).toBe(true);
    expect(refreshCalls).toHaveLength(1);
  });

  it("asks for a new sign-in once WorkOS has ended the old one", async () => {
    const response = await proxy(
      request("/signage", { family_refresh: "ended" }),
    );
    expect(response.status).toBe(307);
  });

  it("keeps the sign-in when WorkOS is down", async () => {
    workosDown = true;
    const response = await proxy(
      request("/signage", { family_refresh: "refresh-a" }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("signing a TV in", () => {
  const check = () =>
    poll(
      request("/api/auth/device/poll", { family_device: "secret-device-code" }),
    );

  it("shows the code and keeps the device's secret from the page", async () => {
    const response = await start(request("/api/auth/device"));
    const body = await response.text();
    expect(JSON.parse(body).userCode).toBe("ABCD-EFGH");
    expect(body).not.toContain("secret-device-code");
    const cookie = response.headers.get("set-cookie");
    expect(cookie).toContain("family_device=secret-device-code");
    expect(cookie).toContain("HttpOnly");
  });

  it.each([
    ["authorization_pending", "pending"],
    ["slow_down", "slow_down"],
    ["access_denied", "denied"],
    ["expired_token", "expired"],
  ])("reports %s as %s", async (error, status) => {
    deviceAnswer = { status: 400, body: { error } };
    expect(await (await check()).json()).toEqual({ status });
  });

  it.each([FAMILY_A, NEW_FAMILY])(
    "signs TV into %s without showing tokens to the page",
    async (family) => {
      const accessToken = await token(family);
      deviceAnswer = {
        status: 200,
        body: { access_token: accessToken, refresh_token: "refresh-a" },
      };
      const response = await check();
      expect(await response.json()).toEqual({
        status: "signed_in",
        familyId: family,
      });
      const cookies = response.headers.getSetCookie();
      expect(cookies.some((c) => c.includes(accessToken))).toBe(true);
      expect(
        cookies.every((c) => !c.includes("refresh-a") || /HttpOnly/.test(c)),
      ).toBe(true);
    },
  );

  it("keeps the organization selected during TV approval without guessing another", async () => {
    memberships = { "refresh-x": [FAMILY_A, FAMILY_B] };
    deviceAnswer = {
      status: 200,
      body: {
        access_token: await token(FAMILY_B),
        refresh_token: "refresh-x",
      },
    };
    expect(await (await check()).json()).toEqual({
      status: "signed_in",
      familyId: FAMILY_B,
    });
    expect(refreshCalls).toEqual([]);
  });

  it("rejects another app's TV token without trying to switch its organization", async () => {
    memberships = { "refresh-other": [FAMILY_A] };
    deviceAnswer = {
      status: 200,
      body: {
        access_token: await token(FAMILY_A, { clientId: "client_other_app" }),
        refresh_token: "refresh-other",
      },
    };
    const response = await check();
    expect(await response.json()).toEqual({ status: "no_family" });
    expect(response.headers.get("set-cookie")).not.toContain("family_access");
    expect(refreshCalls).toEqual([]);
  });

  it("refuses a TV approval without an organization", async () => {
    memberships = { "refresh-x": [FAMILY_A] };
    deviceAnswer = {
      status: 200,
      body: {
        access_token: await token(undefined),
        refresh_token: "refresh-x",
      },
    };
    const response = await check();
    expect(await response.json()).toEqual({ status: "no_family" });
    expect(response.headers.get("set-cookie")).not.toContain("family_access");
  });

  it("forgets the family on sign-out, and signs a browser out of WorkOS", async () => {
    const response = signOut(
      request("/api/auth/sign-out", {
        family_access: await token(FAMILY_A, { claims: { sid: "session_1" } }),
      }),
    );
    const cookies = response.headers.getSetCookie().join("\n");
    expect(cookies).toMatch(/family_access=;/);
    expect(cookies).toMatch(/family_refresh=;/);
    const next = new URL((await response.json()).next);
    expect(next.pathname).toBe("/user_management/sessions/logout");
    expect(next.searchParams.get("session_id")).toBe("session_1");
    expect(next.searchParams.get("return_to")).toBe(
      "https://home.example/sign-in",
    );
  });

  it("still signs out when there is no sign-in left", async () => {
    const response = signOut(request("/api/auth/sign-out"));
    expect((await response.json()).next).toBe("https://home.example/sign-in");
  });
});

describe("signing a phone, tablet or computer in", () => {
  /** Goes to WorkOS's page, as a browser would, and signs in there. */
  async function start(
    from?: string,
    organizationId: string | undefined = FAMILY_A,
  ) {
    const query = from ? `?from=${encodeURIComponent(from)}` : "";
    const response = (await login(
      request(`/api/auth/login${query}`),
    )) as NextResponse;
    const workosPage = new URL(response.headers.get("location")!);
    codes["code-1"] = {
      challenge: workosPage.searchParams.get("code_challenge")!,
      organizationId,
    };
    const cookie = response.cookies.get("family_login")!;
    return { workosPage, cookie, state: workosPage.searchParams.get("state")! };
  }
  const comeBack = (query: string, cookie?: string) =>
    callback(
      request(
        `/api/auth/callback?${query}`,
        cookie ? { family_login: encodeURIComponent(cookie) } : {},
      ),
    );
  const landing = (response: Response) => {
    const url = new URL(response.headers.get("location")!);
    return url.pathname + url.search;
  };

  it("goes to WorkOS's own page, with this app's address to come back to", async () => {
    const { workosPage, cookie, state } = await start("/family");
    expect(workosPage.searchParams.has("organization_id")).toBe(false);
    expect(workosPage.origin + workosPage.pathname).toBe(
      "https://api.workos.com/user_management/authorize",
    );
    expect(Object.fromEntries(workosPage.searchParams)).toMatchObject({
      client_id: CLIENT,
      response_type: "code",
      provider: "authkit",
      redirect_uri: "https://home.example/api/auth/callback",
      code_challenge_method: "S256",
    });
    expect(state.length).toBeGreaterThan(40);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    const { codeVerifier } = JSON.parse(cookie.value);
    expect(workosPage.href).not.toContain(codeVerifier);
  });

  it.each([FAMILY_A, NEW_FAMILY])(
    "comes back signed in for %s without family configuration",
    async (family) => {
      const { cookie, state } = await start("/family?tab=board", family);
      const response = await comeBack(
        `code=code-1&state=${state}`,
        cookie.value,
      );
      expect(landing(response)).toBe(
        "/sign-in?signed_in=1&from=%2Ffamily%3Ftab%3Dboard",
      );
      const access = response.cookies.get("family_access")!;
      expect(access.httpOnly).toBe(true);
      expect(isLetIn(await visit(access.value))).toBe(true);
      expect(
        (await verifyAccessToken(getAuthConfig()!, access.value))
          ?.organizationId,
      ).toBe(family);
      expect(refreshCalls).toEqual([]);
      expect(response.cookies.get("family_refresh")?.value).toBe("refresh-web");
      expect(response.cookies.get("family_login")?.value).toBe("");
    },
  );

  it("asks someone without a name for one, on the way in", async () => {
    resetServersApi();
    const { cookie, state } = await start("/family");
    const response = await comeBack(`code=code-1&state=${state}`, cookie.value);
    expect(landing(response)).toBe(
      "/sign-in?signed_in=1&from=%2Fwelcome%3Ffrom%3D%252Ffamily",
    );
  });

  it("asks WorkOS nothing when an address has tried too often", async () => {
    const { cookie, state } = await start("/family");
    jest
      .mocked(env.SIGN_IN_LIMIT.limit)
      .mockResolvedValueOnce({ success: false });
    const asked = jest.mocked(global.fetch).mock.calls.length;
    const back = await comeBack(`code=code-1&state=${state}`, cookie.value);
    expect(landing(back)).toContain("problem=unavailable");
    expect(jest.mocked(global.fetch).mock.calls).toHaveLength(asked);
  });

  describe("with an app to offer", () => {
    beforeEach(() => {
      process.env.PLAY_TEST_URL = "https://play.example/test";
    });
    afterEach(() => {
      delete process.env.PLAY_TEST_URL;
    });

    const signInWith = async (
      headers: Record<string, string>,
      cookies: Record<string, string> = {},
    ) => {
      const { cookie, state } = await start("/family");
      const back = request(`/api/auth/callback?code=code-1&state=${state}`, {
        family_login: encodeURIComponent(cookie.value),
        ...cookies,
      });
      for (const [name, value] of Object.entries(headers)) {
        back.headers.set(name, value);
      }
      return (await callback(back)) as NextResponse;
    };

    it("offers it once, on the way to the page they wanted", async () => {
      const first = await signInWith({ "user-agent": "Android" });
      expect(landing(first)).toBe(
        "/sign-in?signed_in=1&from=%2Finstall%3Ffrom%3D%252Ffamily",
      );
      const { name, value } = first.cookies.get("app_offered")!;
      const second = await signInWith({}, { [name]: value });
      expect(landing(second)).toBe("/sign-in?signed_in=1&from=%2Ffamily");
    });

    it("offers it again when there is a link for Apple devices too", async () => {
      process.env.TESTFLIGHT_URL = "https://apple.example/test";
      const again = await signInWith({}, { app_offered: "1" });
      expect(landing(again)).toContain("%2Finstall");
      const { name, value } = again.cookies.get("app_offered")!;
      delete process.env.TESTFLIGHT_URL;
      expect([name, value]).toEqual(["app_offered", "2"]);
    });
  });

  it("never sends anyone to another site", async () => {
    const { cookie } = await start("https://evil.example/");
    expect(JSON.parse(cookie.value).returnTo).toBe("/signage");
    const forged = JSON.stringify({
      ...JSON.parse(cookie.value),
      returnTo: "//evil.example",
    });
    const { state } = JSON.parse(cookie.value);
    const response = await comeBack(`code=code-1&state=${state}`, forged);
    expect(landing(response)).toBe("/sign-in?signed_in=1&from=%2Fsignage");
  });

  it("refuses a sign-in that another browser started", async () => {
    const { cookie, state } = await start("/family");
    for (const response of [
      await comeBack(`code=code-1&state=${state}`),
      await comeBack("code=code-1&state=someone-else", cookie.value),
      await comeBack("code=code-1", cookie.value),
    ]) {
      expect(landing(response)).toContain("problem=expired");
      expect(response.cookies.get("family_access")).toBeUndefined();
    }
  });

  it("refuses a code that was started with another secret", async () => {
    const { cookie, state } = await start("/family");
    codes["code-1"].challenge = "another";
    const response = await comeBack(`code=code-1&state=${state}`, cookie.value);
    expect(landing(response)).toBe("/sign-in?problem=expired&from=%2Ffamily");
  });

  it("signs someone without an organization out of WorkOS to try again", async () => {
    const { cookie, state } = await start("/family");
    codes["code-1"].organizationId = undefined;
    memberships = { "refresh-web": [FAMILY_A] };
    const response = await comeBack(`code=code-1&state=${state}`, cookie.value);
    const next = new URL(response.headers.get("location")!);
    expect(next.pathname).toBe("/user_management/sessions/logout");
    expect(next.searchParams.get("return_to")).toBe(
      "https://home.example/sign-in?problem=no_family",
    );
    expect(response.cookies.get("family_access")).toBeUndefined();
  });

  it("explains a cancelled sign-in and an outage", async () => {
    const { cookie, state } = await start("/family");
    expect(
      landing(
        await comeBack(`error=access_denied&state=${state}`, cookie.value),
      ),
    ).toContain("problem=denied");
    workosDown = true;
    expect(
      landing(await comeBack(`code=code-1&state=${state}`, cookie.value)),
    ).toContain("problem=unavailable");
  });

  it("stays shut until the app is set up", async () => {
    delete process.env.WORKOS_CLIENT_ID;
    const response = await login(request("/api/auth/login"));
    expect(landing(response)).toContain("problem=unavailable");
  });
});

describe("signing the phone and tablet app in", () => {
  const VERIFIER = "v".repeat(43);
  const STATE = `app.${"s".repeat(43)}`;
  const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");

  const finish = (body: unknown, type = "application/json") =>
    finishInApp(
      new NextRequest("https://home.example/api/auth/app", {
        method: "POST",
        headers: { "Content-Type": type },
        body: JSON.stringify(body),
      }),
    );
  const comeBack = (query: string) =>
    callback(request(`/api/auth/callback?${query}`));

  it("goes to WorkOS's page with the app's own state and challenge", async () => {
    const response = (await login(
      request(`/api/auth/login?state=${STATE}&code_challenge=${CHALLENGE}`),
    )) as NextResponse;
    const page = new URL(response.headers.get("location")!);
    expect(page.origin).toBe("https://api.workos.com");
    expect(Object.fromEntries(page.searchParams)).toMatchObject({
      state: STATE,
      code_challenge: CHALLENGE,
      code_challenge_method: "S256",
      redirect_uri: "https://home.example/api/auth/callback",
      max_age: "0",
    });
    expect(response.cookies.get("family_login")).toBeUndefined();
  });

  it("treats anything else as a browser's sign-in", async () => {
    for (const query of [
      `state=${STATE}`,
      `state=mine&code_challenge=${CHALLENGE}`,
      `state=${STATE}&code_challenge=plain`,
    ]) {
      const response = (await login(
        request(`/api/auth/login?${query}`),
      )) as NextResponse;
      const page = new URL(response.headers.get("location")!);
      expect(page.searchParams.get("state")).not.toMatch(/^app\./);
      expect(response.cookies.get("family_login")).toBeDefined();
    }
  });

  it("hands the code to the app only, and signs no browser in", async () => {
    const response = await comeBack(`code=code-1&state=${STATE}`);
    expect(response.headers.get("location")).toBe(
      `family.bundu.home://signed-in?state=${STATE}&code=code-1`,
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("tells the app about a cancelled sign-in", async () => {
    const response = await comeBack(`error=access_denied&state=${STATE}`);
    expect(response.headers.get("location")).toBe(
      `family.bundu.home://signed-in?state=${STATE}&problem=denied`,
    );
  });

  it.each([FAMILY_A, NEW_FAMILY])(
    "signs the app in for %s without exposing tokens",
    async (family) => {
      codes["code-1"] = { challenge: CHALLENGE, organizationId: family };
      const response = await finish({ code: "code-1", codeVerifier: VERIFIER });
      const body = await response.json();
      expect(body).toEqual({ status: "signed_in", familyId: family });
      const cookies = response.headers.getSetCookie();
      expect(cookies.some((c) => /^family_access=.*HttpOnly/i.test(c))).toBe(
        true,
      );
      expect(cookies.some((c) => /^family_refresh=.*HttpOnly/i.test(c))).toBe(
        true,
      );
    },
  );

  it("opens nothing for a code without the app's own secret", async () => {
    codes["code-1"] = { challenge: CHALLENGE, organizationId: FAMILY_A };
    for (const body of [
      { code: "code-1", codeVerifier: "x".repeat(43) },
      { code: "code-1" },
      { codeVerifier: VERIFIER },
      null,
    ]) {
      const response = await finish(body);
      expect(await response.json()).toEqual({ status: "expired" });
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("ignores a form that another website sends", async () => {
    codes["code-1"] = { challenge: CHALLENGE, organizationId: FAMILY_A };
    const body = { code: "code-1", codeVerifier: VERIFIER };
    const response = await finish(body, "text/plain");
    expect(await response.json()).toEqual({ status: "expired" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("refuses an account without an organization", async () => {
    codes["code-1"] = { challenge: CHALLENGE, organizationId: undefined };
    const response = await finish({ code: "code-1", codeVerifier: VERIFIER });
    expect(await response.json()).toEqual({ status: "no_family" });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("fails without signing in while WorkOS is down", async () => {
    workosDown = true;
    const response = await finish({ code: "code-1", codeVerifier: VERIFIER });
    expect(response.status).toBe(500);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
