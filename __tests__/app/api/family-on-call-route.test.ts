/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/family/on-call/route";

jest.mock(
  "cloudflare:workers",
  () => ({
    env: {
      CALL_ROOM: {
        getByName: (family: string) => ({
          names: async () => (family === "org_a" ? ["Tino"] : ["Stranger"]),
        }),
      },
    },
  }),
  { virtual: true },
);
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    token === "good" ? { userId: "me", organizationId: "org_a" } : null,
}));

const ask = (token: string) =>
  GET(
    new NextRequest("https://home.example/api/family/on-call", {
      headers: { cookie: `family_access=${token}` },
    }),
  );

it("names who is on the call of their own family", async () => {
  expect(await (await ask("good")).json()).toEqual({
    data: { names: ["Tino"] },
  });
});

it("tells nothing to someone who isn't signed in", async () => {
  expect((await ask("bad")).status).toBe(401);
});
