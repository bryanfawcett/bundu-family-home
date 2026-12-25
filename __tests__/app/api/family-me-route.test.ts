/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/family/me/route";
import type { FamilyRoom } from "@/worker/family-room";
import { KEY, resetServersApi, sharedNames } from "../../servers-api";
import { env, resetRooms } from "../../cloudflare-workers";

jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    token === "good"
      ? { userId: "me", organizationId: "org_a", isGuardian: true }
      : null,
}));

const realFetch = global.fetch;
const ask = (token: string) =>
  GET(
    new NextRequest("https://home.example/api/family/me", {
      headers: { cookie: `family_access=${token}` },
    }),
  );

const roomOf = (id: string) =>
  env.FAMILY_ROOM.getByName(id) as unknown as FamilyRoom;

beforeEach(() => {
  resetRooms();
  resetServersApi();
  process.env.SERVERS_API_KEY = KEY;
  const room = roomOf("org_a");
  room.setName("p1", "mum", "Mum");
  room.wait("me", "Dad");
  room.wait("rudo", "Rudo");
  roomOf("org_b").setName("p2", "x", "Stranger");
});
afterEach(() => {
  global.fetch = realFetch;
});

it("says who is signed in, and names only their own family", async () => {
  global.fetch = jest.fn(async () =>
    Response.json({
      data: {
        me: { email: "a@example.com", firstName: "Ada", lastName: null },
        organizations: [
          { name: "Work", isCurrent: false },
          { name: "The Moyos", isCurrent: true },
        ],
      },
    }),
  ) as unknown as typeof fetch;
  expect(await (await ask("good")).json()).toEqual({
    data: {
      name: "Ada",
      email: "a@example.com",
      familyName: "The Moyos",
      isParent: true,
      here: ["Mum"],
      waiting: ["Rudo"],
      askedToDelete: null,
    },
  });
});

it("uses the name every Mukoko app has", async () => {
  jest.spyOn(console, "error").mockImplementation();
  global.fetch = jest.fn().mockRejectedValue(new Error("down"));
  sharedNames.set("good", "Ada Moyo");
  expect((await (await ask("good")).json()).data.name).toBe("Ada Moyo");
});

it("still answers when WorkOS doesn't", async () => {
  jest.spyOn(console, "error").mockImplementation();
  global.fetch = jest.fn().mockRejectedValue(new Error("down"));
  const response = await ask("good");
  expect(response.status).toBe(200);
  expect((await response.json()).data).toMatchObject({
    email: null,
    here: ["Mum"],
  });
});

it("tells nothing to someone who isn't signed in", async () => {
  expect((await ask("bad")).status).toBe(401);
});
