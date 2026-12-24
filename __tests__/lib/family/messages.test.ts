/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as join } from "@/app/api/family/join/route";
import { PUT as setMember } from "@/app/api/family/members/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import { env, resetRooms, sockets } from "../../cloudflare-workers";
import { KEY, resetServersApi } from "../../servers-api";

const people: Record<string, FamilySession> = {
  child: { userId: "user_1", organizationId: "org_a" },
  parent: { userId: "user_2", organizationId: "org_a" },
  invited: { userId: "user_3", organizationId: "org_a" },
  uninvited: { userId: "user_4", organizationId: "org_a" },
  stranger: { userId: "user_5", organizationId: "org_b" },
  unlinked: { userId: "user_6", organizationId: "org_c" },
};

// The sign-in itself is tested in family-sign-in.test.ts.
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({
    circleIds: new Map([
      ["org_a", "circle-a"],
      ["org_b", "circle-b"],
    ]),
  }),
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
  process.env.SERVERS_API_KEY = KEY;
  resetRooms();
  resetServersApi({
    "circle-a": {
      child: ["member", "active"],
      parent: ["owner", "active"],
      invited: ["member", "invited"],
    },
    "circle-b": { stranger: ["owner", "active"] },
  });
  await call(join, "child", "", { name: "Tari" });
  await call(join, "parent", "", { name: "Mum" });
  await call(join, "stranger", "", { name: "Zed" });
});

it("shares a message with the family and with no other family", async () => {
  expect((await write("child", "  Hello  ")).status).toBe(201);
  const [message] = (await view("parent")).chat;
  expect(message).toMatchObject({
    text: "Hello",
    // Without its zone, a phone would read this as its own local time.
    dateCreated: "2026-12-24T09:00:00.123000Z",
    author: { id: "child", name: "Tari" },
  });
  expect((await view("stranger")).chat).toEqual([]);
});

it("lets nobody in without a sign-in", async () => {
  for (const handler of [GET, POST, DELETE, join, setMember]) {
    expect((await call(handler, "nobody")).status).toBe(401);
  }
});

it("opens nothing for a family with no circle", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation();
  expect((await call(GET, "unlinked")).status).toBe(500);
  quiet.mockRestore();
});

it("never signs anyone out because the API refused this app", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation();
  process.env.SERVERS_API_KEY = "wrong";
  expect((await call(GET, "child")).status).toBe(500);
  quiet.mockRestore();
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

it("counts a message as sent even when screens can't be told", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation();
  const room = jest
    .spyOn(env.FAMILY_ROOM.getByName("org_a"), "announce")
    .mockImplementation(() => {
      throw new Error("unreachable");
    });
  expect((await write("child", "hi")).status).toBe(201);
  room.mockRestore();
  quiet.mockRestore();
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

it("reads further back than the API gives at once", async () => {
  for (let i = 0; i < 230; i++) await write("child", `${i}`);
  const room = await view("child", "?chat=220");
  expect(room.chat).toHaveLength(220);
  expect(room.chat[0].text).toBe("10");
  expect(room.hasEarlierChat).toBe(true);
});

it("refuses anything that isn't a message", async () => {
  for (const text of ["", "   ", 5, null, "x".repeat(2001)]) {
    expect((await write("child", text)).status).toBe(400);
  }
  expect((await write("child", "hi", "other")).status).toBe(400);
});

describe("joining", () => {
  it("shows nothing until someone invited accepts, under their name", async () => {
    await write("child", "a secret");
    const before = await view("invited");
    expect(before.me.joined).toBe(false);
    expect(before.chat).toEqual([]);
    expect((await write("invited", "hi")).status).toBe(403);
    for (const name of ["", " ", undefined, "x".repeat(31)]) {
      expect((await call(join, "invited", "", { name })).status).toBe(400);
    }
    expect((await call(join, "invited", "", { name: "Rudo" })).status).toBe(
      200,
    );
    expect((await view("invited")).chat).toHaveLength(1);
    expect((await write("invited", "hi")).status).toBe(201);
    expect((await view("child")).chat[1].author.name).toBe("Rudo");
  });

  it("is only for people a parent has invited", async () => {
    const refused = await call(join, "uninvited", "", { name: "Sam" });
    expect(refused.status).toBe(403);
    expect((await refused.json()).error).toMatch(/Ask a parent/);
    expect((await view("uninvited")).me.joined).toBe(false);
  });
});

describe("removing messages", () => {
  const remove = (who: string, kind: string, id: string) =>
    call(DELETE, who, `?kind=${kind}&id=${id}`);

  it.each(["chat", "notice"] as const)(
    "lets people remove their own %s, and a parent anyone's",
    async (kind) => {
      const read = async () => {
        const room = await view("child");
        return kind === "chat" ? room.chat : [...room.notices].reverse();
      };
      await write("child", "mine", kind);
      await write("parent", "hers", kind);
      const [mine, hers] = await read();
      expect((await remove("child", kind, hers.id)).status).toBe(403);
      expect((await remove("stranger", kind, hers.id)).status).toBe(403);
      expect((await remove("child", kind, mine.id)).status).toBe(200);
      await write("child", "another", kind);
      const another = (await read())[1];
      expect((await remove("parent", kind, another.id)).status).toBe(200);
      expect((await read()).map(({ text }) => text)).toEqual(["hers"]);
    },
  );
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
    await set("parent", "child", true);
    expect((await write("child", "hi")).status).toBe(201);
  });

  it("is only for the family's own parents", async () => {
    expect((await set("child", "parent", false)).status).toBe(403);
    expect((await set("stranger", "child", false)).status).toBe(403);
    expect((await view("child")).members).toEqual([]);
    expect((await view("parent")).members.map(({ name }) => name)).toEqual([
      "Mum",
      "Tari",
    ]);
  });
});
