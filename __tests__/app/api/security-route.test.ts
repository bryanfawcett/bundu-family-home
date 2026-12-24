/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/security/route";

let jar: Record<string, string>;
let session: object | null;
let workos: jest.Mock;

jest.mock("@/lib/auth/workos", () => ({
  ...jest.requireActual("@/lib/auth/workos"),
  getAuthConfig: () => ({ clientId: "client", familyIds: ["org_one"] }),
  verifyAccessToken: async () => session,
}));

const url = "https://home.example/api/security";
const ask = (init?: { method: string; body: string }) =>
  new NextRequest(url, {
    ...init,
    headers: {
      cookie: Object.entries(jar)
        .map((pair) => pair.join("="))
        .join("; "),
    },
  });
const post = (body: object) =>
  POST(ask({ method: "POST", body: JSON.stringify(body) }));
const answers = (data: object) =>
  workos.mockImplementation(async () => Response.json({ data }));
const sent = () => {
  const [address, init] = workos.mock.calls[0];
  return { address, headers: init.headers, ...JSON.parse(init.body) };
};

beforeEach(() => {
  jar = { family_access: "own-token" };
  session = { userId: "user", organizationId: "org_one" };
  workos = jest.fn();
  global.fetch = workos;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

it("asks WorkOS nothing without a sign-in", async () => {
  session = null;
  const get = await GET(ask());
  expect([get.status, (await post({ action: "send-code" })).status]).toEqual([
    401, 401,
  ]);
  expect(workos).not.toHaveBeenCalled();
});

it("reads with the person's own token", async () => {
  answers({
    me: {
      email: "gogo@example.com",
      firstName: "Gogo",
      lastName: null,
      mfaEnabled: true,
    },
    passkeys: [{ id: "p1", createdAt: "2026-01-01", lastVerifiedAt: null }],
    authenticationSettings: { mfaEnabled: true },
  });
  const response = await GET(ask());
  expect(await response.json()).toEqual({
    name: "Gogo",
    email: "gogo@example.com",
    twoFactor: { on: true, available: true },
    passkeys: [{ id: "p1", createdAt: "2026-01-01", lastUsedAt: null }],
  });
  expect(sent().headers.Authorization).toBe("Bearer own-token");
});

it("changes nothing until the emailed code is confirmed", async () => {
  for (const action of [
    "start-two-factor",
    "finish-two-factor",
    "stop-two-factor",
    "remove-passkey",
  ]) {
    const response = await post({ action });
    expect(await response.json()).toEqual({ ok: false, reason: "confirm" });
  }
  expect(workos).not.toHaveBeenCalled();
});

it("keeps the proof in a cookie that scripts can't read", async () => {
  answers({
    result: {
      __typename: "CurrentEmailVerified",
      elevatedAccessToken: "proof",
      expiresAt: "2030-01-01T00:00:00.000Z",
    },
  });
  const response = await post({
    action: "check-code",
    challengeId: "c1",
    code: "123 456",
  });
  expect(sent().variables.input).toEqual({
    authenticationChallengeId: "c1",
    code: "123456",
  });
  expect(await response.json()).toEqual({ ok: true });
  const cookie = response.headers.get("set-cookie") ?? "";
  expect(cookie).toContain("family_elevated=proof");
  expect(cookie).toMatch(/httponly/i);
  expect(cookie).toMatch(/samesite=strict/i);
});

it("removes a passkey with the proof", async () => {
  jar.family_elevated = "proof";
  answers({ result: { __typename: "PasskeyDeleted" } });
  const response = await post({ action: "remove-passkey", passkeyId: "p1" });
  expect(await response.json()).toEqual({ ok: true });
  expect(sent().variables.input).toEqual({
    elevatedAccessToken: "proof",
    passkeyId: "p1",
  });
});

it.each([
  ["ElevatedAccessTokenExpired", "confirm"],
  ["TotpVerificationFailed", "wrong-code"],
  ["TotpAlreadyEnrolled", "already-done"],
])("explains %s as %s", async (typename, reason) => {
  jar.family_elevated = "proof";
  answers({ result: { __typename: typename } });
  const response = await post({
    action: "finish-two-factor",
    challengeId: "c1",
    code: "1",
  });
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ ok: false, reason });
});

it("fails, instead of guessing, when WorkOS refuses the token", async () => {
  workos.mockImplementation(async () =>
    Response.json({
      data: null,
      errors: [{ extensions: { code: "UNAUTHENTICATED" } }],
    }),
  );
  expect((await GET(ask())).status).toBe(500);
});
