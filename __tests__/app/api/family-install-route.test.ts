/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/family/install/route";

jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    token === "good" ? { userId: "me", organizationId: "org_a" } : null,
}));

const LINK = "https://play.google.com/apps/testing/family.bundu.home";
const ask = (token: string) =>
  GET(
    new NextRequest("https://home.example/api/family/install", {
      headers: { cookie: `family_access=${token}` },
    }),
  );

beforeEach(() => {
  process.env.PLAY_TEST_URL =
    "https://play.google.com/apps/internaltest/old-link";
});
afterEach(() => {
  delete process.env.PLAY_TEST_URL;
});

it("gives a family member the closed link even if an old internal setting remains", async () => {
  expect(await (await ask("good")).json()).toEqual({
    data: { android: LINK, apple: null },
  });
});

it("never gives it to someone who isn't signed in", async () => {
  const response = await ask("bad");
  expect(response.status).toBe(401);
  expect(await response.text()).not.toContain(LINK);
});
