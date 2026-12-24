/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as join } from "@/app/api/family/join/route";
import { PUT as rename } from "@/app/api/family/name/route";
import { PUT as setMember } from "@/app/api/family/members/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import type { FamilyRoom } from "@/worker/family-room";
import { env, resetRooms, sockets } from "../../cloudflare-workers";
import {
  accounts,
  clashOnce,
  KEY,
  resetServersApi,
  sessions,
  sharedNames,
  startCircle,
} from "../../servers-api";

const PEOPLE: Record<string, [organizationId: string, isGuardian?: boolean]> = {
  parent: ["org_a", true],
  child: ["org_a"],
  newcomer: ["org_a"],
  "mum-on-tv": ["org_a", true],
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
/** WorkOS puts them in this family, or takes them out of it. */
const belongs = (who: string, org: string | null, isGuardian = false) =>
  org ? sessions.set(who, { org, isGuardian }) : sessions.delete(who);
/** Long enough for a place to be checked against WorkOS again. */
const later = () => {
  now += 10 * 60_000;
};
let now = Date.now();

beforeEach(async () => {
  jest.spyOn(Date, "now").mockImplementation(() => now);
  later();
  sessions.clear();
  for (const [who, [org, isGuardian]] of Object.entries(PEOPLE)) {
    belongs(who, org, isGuardian);
  }
  process.env.SERVERS_API_KEY = KEY;
  resetRooms();
  resetServersApi();
  // Everyone sees the page before they give a name.
  await view("parent");
  for (const who of ["parent", "stranger", "child"]) await enter(who);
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
  for (const handler of [GET, POST, DELETE, join, rename, setMember]) {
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
  it("shows the board and chat to everyone in the family, and lets them write once they give a name", async () => {
    await write("child", "a message");
    await write("child", "a notice", "notice");
    for (const name of ["", " ", undefined, "x".repeat(121)]) {
      expect((await call(join, "newcomer", "", { name })).status).toBe(400);
    }
    const before = await view("newcomer");
    expect(before.me).toMatchObject({
      joined: false,
      isWaiting: false,
      canWrite: false,
    });
    expect(before.chat.map(({ text }) => text)).toEqual(["a message"]);
    expect(before.notices.map(({ text }) => text)).toEqual(["a notice"]);
    expect((await view("child")).circle).toHaveLength(2);
    expect((await write("newcomer", "hi")).status).toBe(403);

    await call(join, "newcomer", "", { name: "Rudo" });
    const after = await view("newcomer");
    expect(after.me).toMatchObject({ joined: true, isGuardian: false });
    expect(after.chat).toHaveLength(1);
    expect((await write("newcomer", "hi")).status).toBe(201);
    expect((await view("child")).chat[1].author.name).toBe("Rudo");
  });

  it("knows one person by each account they sign in with", async () => {
    accounts.set("mum-on-tv", "parent");
    await write("child", "a notice", "notice");
    const onTv = await view("mum-on-tv");
    expect(onTv.me).toMatchObject({ id: "parent", joined: true });
    expect(onTv.notices).toHaveLength(1);
    // The first account keeps its place, also after the next check.
    later();
    for (const who of ["parent", "mum-on-tv", "parent"]) {
      expect((await view(who)).me).toMatchObject({
        id: "parent",
        joined: true,
      });
    }
    expect((await view("child")).circle).toHaveLength(2);
  });

  it("shows nothing to a signed-in person the family doesn't have", async () => {
    await write("child", "a secret", "notice");
    belongs("newcomer", null);
    const room = await view("newcomer");
    expect(room).toMatchObject({ chat: [], notices: [], circle: [] });
  });

  it("follows WorkOS on who is a parent", async () => {
    belongs("child", "org_a", true);
    expect((await view("child")).me.isGuardian).toBe(false);
    later();
    expect((await view("child")).me.isGuardian).toBe(true);
    belongs("child", "org_a");
    later();
    expect((await view("child")).me.isGuardian).toBe(false);
  });

  it("shows nothing more to someone who has left the family", async () => {
    await write("parent", "a secret");
    belongs("child", null);
    later();
    const room = await view("child");
    expect(room.me).toMatchObject({ joined: false, isWaiting: false });
    expect(room.chat).toEqual([]);
    expect((await enter("child")).status).toBe(403);
  });

  it("opens the chat when two screens open it at once", async () => {
    await enter("newcomer");
    clashOnce();
    expect((await view("newcomer")).me.joined).toBe(true);
  });

  it("waits for a parent to go first, then opens itself", async () => {
    await enter("early");
    expect((await view("early")).me).toMatchObject({
      joined: false,
      isWaiting: true,
    });
    PEOPLE.late = ["org_c", true];
    belongs("late", "org_c", true);
    await enter("late");
    expect((await view("late")).me).toMatchObject({
      joined: true,
      isGuardian: true,
    });
    expect((await view("early")).me.joined).toBe(true);
  });

  it("never tells a parent that a parent has to go first", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation();
    const quietWarn = jest.spyOn(console, "warn").mockImplementation();
    resetRooms();
    resetServersApi();
    // Their sign-in says they are a parent, and the API still says no.
    belongs("parent", "org_a", false);
    const response = await enter("parent");
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("not in your account");
    // The page says the same before they give a name.
    expect((await call(GET, "parent")).status).toBe(503);
    quiet.mockRestore();
    quietWarn.mockRestore();
  });

  it("keeps the circle a parent started before", async () => {
    const circleId = startCircle("first");
    const room = env.FAMILY_ROOM.getByName("org_d") as FamilyRoom;
    room.setCircle(circleId);
    room.setName("first", "first", "Mum");
    PEOPLE.second = ["org_d", true];
    PEOPLE.first = ["org_d", true];
    for (const who of ["first", "second"]) belongs(who, "org_d", true);

    // Only the parent who started it can bring it along.
    await enter("second");
    expect((await view("second")).me.isWaiting).toBe(true);
    expect((await view("first")).me.isGuardian).toBe(true);
    expect((await view("second")).me.isGuardian).toBe(true);
    expect(room.look().circleId).toBe(circleId);
  });

  it("says so when the account has no Mukoko profile", async () => {
    const refused = await enter("no-profile");
    expect(refused.status).toBe(403);
    expect((await refused.json()).error).toMatch(/no Mukoko profile/);
  });
});

describe("names", () => {
  const authorOf = async (who: string) =>
    (await view(who)).chat.at(-1)?.author.name;

  it("gives Mukoko the name someone typed here before it was shared", async () => {
    sharedNames.clear();
    later();
    await view("child");
    expect(sharedNames.get("child")).toBe("Tari");
    // Nobody can do it for someone else.
    expect(sharedNames.has("parent")).toBe(false);
  });

  it("shows the name from Mukoko, and never replaces it with one typed here", async () => {
    await write("child", "hi");
    sharedNames.set("child", "Tariro Moyo");
    later();
    expect(await authorOf("parent")).toBe("Tariro Moyo");
    await enter("child");
    expect(sharedNames.get("child")).toBe("Tariro Moyo");
    expect(await authorOf("child")).toBe("Tariro Moyo");
  });

  it("doesn't take an email address or a stand-in for a name", async () => {
    await write("child", "hi");
    for (const name of ["tari@example.com", "Family member"]) {
      sharedNames.set("child", name);
      later();
      expect(await authorOf("parent")).toBe("Tari");
    }
  });

  it("changes someone's name everywhere at once", async () => {
    await write("child", "hi");
    const response = await call(rename, "child", "", {
      name: " Tariro  Moyo ",
    });
    expect(await response.json()).toEqual({ data: { name: "Tariro Moyo" } });
    expect(sharedNames.get("child")).toBe("Tariro Moyo");
    expect(await authorOf("parent")).toBe("Tariro Moyo");
    for (const name of ["", " ", 5, "a@example.com", "x".repeat(121)]) {
      expect((await call(rename, "child", "", { name })).status).toBe(400);
    }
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
