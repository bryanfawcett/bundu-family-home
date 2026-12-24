/** @jest-environment node */
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { NextRequest } from "next/server";
import { POST as poll } from "@/app/api/auth/device/poll/route";
import { POST as start } from "@/app/api/auth/device/route";
import { POST as signOut } from "@/app/api/auth/sign-out/route";
import { getAuthConfig, verifyAccessToken } from "@/lib/auth/workos";
import { proxy } from "@/proxy";

const CLIENT = "client_family_app";
const ISSUER = "https://api.workos.com/user_management/client_default";
const FAMILY_A = "org_family_a";
const FAMILY_B = "org_family_b";
const BUSINESS = "org_business";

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
  process.env.FAMILY_ORGANIZATION_IDS = `${FAMILY_A}, ${FAMILY_B}`;
  memberships = {};
  refreshCalls = [];
  workosDown = false;
  deviceAnswer = { status: 400, body: { error: "authorization_pending" } };
  global.fetch = jest.fn(workos) as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  delete process.env.WORKOS_CLIENT_ID;
  delete process.env.FAMILY_ORGANIZATION_IDS;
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

  it("opens for a member of an approved family", async () => {
    expect(isLetIn(await visit(await token(FAMILY_A)))).toBe(true);
    expect(isLetIn(await visit(await token(FAMILY_B)))).toBe(true);
  });

  it.each([
    ["a business in the same WorkOS account", () => token(BUSINESS)],
    ["an account in no organization", () => token(undefined)],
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

  it("shuts a family out as soon as it is no longer approved", async () => {
    const accessToken = await token(FAMILY_B);
    process.env.FAMILY_ORGANIZATION_IDS = FAMILY_A;
    expect(isLetIn(await visit(accessToken))).toBe(false);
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

  it.each(["WORKOS_CLIENT_ID", "FAMILY_ORGANIZATION_IDS"])(
    "stays shut for everyone without %s",
    async (name) => {
      const accessToken = await token(FAMILY_A);
      delete process.env[name];
      expect(isLetIn(await visit(accessToken))).toBe(false);
    },
  );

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

  it("signs a member in without showing tokens to the page", async () => {
    const accessToken = await token(FAMILY_A);
    deviceAnswer = {
      status: 200,
      body: { access_token: accessToken, refresh_token: "refresh-a" },
    };
    const response = await check();
    expect(await response.json()).toEqual({
      status: "signed_in",
      familyId: FAMILY_A,
    });
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((c) => c.includes(accessToken))).toBe(true);
    expect(
      cookies.every((c) => !c.includes("refresh-a") || /HttpOnly/.test(c)),
    ).toBe(true);
  });

  it("switches someone who is also in a business to their own family", async () => {
    memberships = { "refresh-x": [BUSINESS, FAMILY_B] };
    deviceAnswer = {
      status: 200,
      body: {
        access_token: await token(BUSINESS),
        refresh_token: "refresh-x",
      },
    };
    expect(await (await check()).json()).toEqual({
      status: "signed_in",
      familyId: FAMILY_B,
    });
  });

  it("refuses someone who is in no approved family", async () => {
    memberships = { "refresh-x": [BUSINESS] };
    deviceAnswer = {
      status: 200,
      body: {
        access_token: await token(BUSINESS),
        refresh_token: "refresh-x",
      },
    };
    const response = await check();
    expect(await response.json()).toEqual({ status: "no_family" });
    expect(response.headers.get("set-cookie")).not.toContain("family_access");
  });

  it("forgets the family on sign-out", () => {
    const cookies = signOut().headers.getSetCookie().join("\n");
    expect(cookies).toMatch(/family_access=;/);
    expect(cookies).toMatch(/family_refresh=;/);
  });
});
