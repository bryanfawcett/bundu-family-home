/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as join } from "@/app/api/family/join/route";
import {
  POST as addMember,
  PUT as setMember,
} from "@/app/api/family/members/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import { env, resetRooms, sockets } from "../../cloudflare-workers";
import { clashOnce, KEY, resetServersApi } from "../../servers-api";

const PEOPLE: Record<string, [organizationId: string, isGuardian?: boolean]> = {
  parent: ["org_a", true],
  child: ["org_a"],
  newcomer: ["org_a"],
  "no-profile": ["org_a"],
  stranger: ["org_b", true],
  early: ["org_c"],
};

// The sign-in itself is tested in family-sign-in.test.ts.
jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (
    _config: unknown,
    userId: string,
  ): Promise<FamilySession | null> => {
    const [organizationId, isGuardian = false] = PEOPLE[userId] ?? [];
    return organizationId ? { userId, organizationId, isGuardian } : null;
  },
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

const NAMES: Record<string, string> = { parent: "Mum", child: "Tari" };
const enter = (who: string) => call(join, who, "", { name: NAMES[who] ?? who });
const letIn = (who: string, id: string) => call(addMember, who, "", { id });

beforeEach(async () => {
  process.env.SERVERS_API_KEY = KEY;
  resetRooms();
  resetServersApi();
  // Everyone sees the page before they give a name.
  await view("parent");
  for (const who of ["parent", "stranger", "child"]) await enter(who);
  await letIn("parent", "child");
  await view("child");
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
  for (const handler of [GET, POST, DELETE, join, addMember, setMember]) {
    expect((await call(handler, "nobody")).status).toBe(401);
  }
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
  it("shows nothing until a parent lets someone in, then opens itself", async () => {
    await write("child", "a secret");
    for (const name of ["", " ", undefined, "x".repeat(31)]) {
      expect((await call(join, "newcomer", "", { name })).status).toBe(400);
    }
    expect((await view("newcomer")).me.isWaiting).toBe(false);
    await call(join, "newcomer", "", { name: "Rudo" });
    const before = await view("newcomer");
    expect(before.me).toMatchObject({ joined: false, isWaiting: true });
    expect(before.chat).toEqual([]);
    expect((await write("newcomer", "hi")).status).toBe(403);

    expect((await view("child")).waiting).toEqual([]);
    const { waiting } = await view("parent");
    expect(waiting).toEqual([{ id: "newcomer", name: "Rudo" }]);
    expect((await letIn("parent", waiting[0].id)).status).toBe(200);

    const after = await view("newcomer");
    expect(after.me).toMatchObject({ joined: true, isWaiting: false });
    expect(after.chat).toHaveLength(1);
    expect((await write("newcomer", "hi")).status).toBe(201);
    expect((await view("child")).chat[1].author.name).toBe("Rudo");
    expect((await view("parent")).waiting).toEqual([]);
  });

  it("only lets parents let in people who asked their own family", async () => {
    await enter("newcomer");
    for (const who of ["child", "newcomer", "stranger"]) {
      expect((await letIn(who, "newcomer")).status).toBe(403);
    }
    expect((await letIn("parent", "someone-else")).status).toBe(403);
    expect((await view("newcomer")).me.joined).toBe(false);
  });

  it("gives every WorkOS parent a parent's place, without being asked", async () => {
    PEOPLE.father = ["org_a", true];
    await enter("father");
    expect((await view("father")).me.isWaiting).toBe(true);
    await view("child");
    expect((await view("father")).me.joined).toBe(false);
    await view("parent");
    expect((await view("father")).me).toMatchObject({
      joined: true,
      isGuardian: false,
    });
    await view("parent");
    expect((await view("father")).me.isGuardian).toBe(true);

    await enter("newcomer");
    expect((await letIn("father", "newcomer")).status).toBe(200);
    expect((await view("newcomer")).me).toMatchObject({
      joined: true,
      isGuardian: false,
    });
  });

  it("makes someone a parent once WorkOS says they are", async () => {
    PEOPLE.child = ["org_a", true];
    await view("child");
    await view("parent");
    expect((await view("child")).me.isGuardian).toBe(true);
    PEOPLE.child = ["org_a"];
  });

  it("opens the chat when two screens open it at once", async () => {
    await enter("newcomer");
    await letIn("parent", "newcomer");
    clashOnce();
    expect((await view("newcomer")).me.joined).toBe(true);
  });

  it("waits for a parent to start the family", async () => {
    await enter("early");
    expect((await view("early")).me).toMatchObject({
      joined: false,
      isWaiting: true,
    });
    PEOPLE.late = ["org_c", true];
    await enter("late");
    expect((await view("late")).waiting).toEqual([
      { id: "early", name: "early" },
    ]);
  });

  it("says so when the account has no Mukoko profile", async () => {
    const refused = await enter("no-profile");
    expect(refused.status).toBe(403);
    expect((await refused.json()).error).toMatch(/no Mukoko profile/);
    expect((await view("parent")).waiting).toEqual([]);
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
