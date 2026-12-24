/** @jest-environment node */
import { NextRequest } from "next/server";
import { PUT as setMe } from "@/app/api/family/me/route";
import { PUT as setMember } from "@/app/api/family/members/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import { resetRooms, sockets } from "../../cloudflare-workers";

const people: Record<string, FamilySession> = {
  child: { userId: "child", organizationId: "org_a", isGuardian: false },
  parent: { userId: "parent", organizationId: "org_a", isGuardian: true },
  stranger: { userId: "stranger", organizationId: "org_b", isGuardian: true },
};

// The sign-in itself is tested in family-sign-in.test.ts.
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (_config: unknown, token: string) =>
    people[token] ?? null,
}));

type Handler = (request: NextRequest) => Promise<Response>;

function call(handler: Handler, who: string, query = "", body?: unknown) {
  return handler(
    new NextRequest(`https://home.example/api/family${query}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { cookie: `family_access=${who}` },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    }),
  );
}

const view = async (who: string, query = ""): Promise<FamilyRoomView> =>
  (await (await call(GET, who, query)).json()).data;
const write = (who: string, text: unknown, kind = "chat") =>
  call(POST, who, "", { kind, text });

beforeEach(async () => {
  resetRooms();
  await call(setMe, "child", "", { name: "Tari" });
  await call(setMe, "parent", "", { name: "Mum" });
  await call(setMe, "stranger", "", { name: "Zed" });
});

it("shares a message with the family and with no other family", async () => {
  expect((await write("child", "  Hello  ")).status).toBe(201);
  const [message] = (await view("parent")).chat;
  expect(message).toMatchObject({
    text: "Hello",
    author: { id: "child", name: "Tari" },
  });
  expect((await view("stranger")).chat).toEqual([]);
});

it("lets nobody in without a sign-in", async () => {
  for (const handler of [GET, POST, DELETE, setMe, setMember]) {
    expect((await call(handler, "nobody")).status).toBe(401);
  }
});

it("tells connected screens that something changed, but not what", async () => {
  const screen = { send: jest.fn() };
  const other = { send: jest.fn() };
  sockets.set("org_a", [screen]);
  sockets.set("org_b", [other]);
  await write("child", "a secret");
  expect(screen.send.mock.calls).toEqual([["changed"]]);
  expect(other.send).not.toHaveBeenCalled();
});

it("keeps the chat and the board apart, in the order each is read", async () => {
  for (const text of ["one", "two", "three"]) await write("child", text);
  await write("parent", "old", "notice");
  await write("parent", "new", "notice");
  const room = await view("child", "?chat=2");
  expect(room.chat.map(({ text }) => text)).toEqual(["two", "three"]);
  expect(room.hasEarlierChat).toBe(true);
  expect(room.notices.map(({ text }) => text)).toEqual(["new", "old"]);
});

it("refuses anything that isn't a message", async () => {
  for (const text of ["", "   ", 5, null, "x".repeat(2001)]) {
    expect((await write("child", text)).status).toBe(400);
  }
  expect((await write("child", "hi", "other")).status).toBe(400);
});

it("asks for a name before the first message", async () => {
  resetRooms();
  expect((await write("child", "hi")).status).toBe(409);
  expect((await view("child")).me.name).toBeNull();
});

describe("removing messages", () => {
  const remove = (who: string, id: number) => call(DELETE, who, `?id=${id}`);

  it("lets people remove their own, and a parent anyone's", async () => {
    await write("child", "mine");
    await write("parent", "hers");
    const [mine, hers] = (await view("child")).chat;
    expect((await remove("child", hers.id)).status).toBe(404);
    expect((await remove("stranger", hers.id)).status).toBe(404);
    expect((await remove("child", mine.id)).status).toBe(200);
    await write("child", "another");
    const another = (await view("child")).chat[1];
    expect((await remove("parent", another.id)).status).toBe(200);
    expect((await view("child")).chat.map(({ text }) => text)).toEqual([
      "hers",
    ]);
  });
});

describe("turning writing off", () => {
  const set = (who: string, id: string, canWrite: unknown) =>
    call(setMember, who, "", { id, canWrite });

  it("stops the child writing, not reading, until it is on again", async () => {
    await write("parent", "hello");
    expect((await set("parent", "child", false)).status).toBe(200);
    expect((await write("child", "hi")).status).toBe(403);
    const room = await view("child");
    expect(room.me.canWrite).toBe(false);
    expect(room.chat).toHaveLength(1);
    // Choosing a new name is no way around it.
    await call(setMe, "child", "", { name: "Someone else" });
    expect((await write("child", "hi")).status).toBe(403);
    await set("parent", "child", true);
    expect((await write("child", "hi")).status).toBe(201);
  });

  it("is only for the family's own parents", async () => {
    expect((await set("child", "parent", false)).status).toBe(403);
    expect((await set("stranger", "child", false)).status).toBe(404);
    expect((await view("child")).members).toEqual([]);
    expect((await view("parent")).members).toHaveLength(2);
  });
});
