/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as join } from "@/app/api/family/join/route";
import {
  DELETE as keepAccount,
  POST as deleteAccount,
} from "@/app/api/family/deletion/route";
import { PUT as rename } from "@/app/api/family/name/route";
import { PUT as setMember } from "@/app/api/family/members/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import {
  DELETE as unblock,
  POST as block,
} from "@/app/api/family/blocks/route";
import {
  DELETE as takeBack,
  PUT as react,
} from "@/app/api/family/reactions/route";
import {
  DELETE as leaveReport,
  POST as report,
} from "@/app/api/family/reports/route";
import {
  GET as openPhoto,
  POST as sendPhoto,
} from "@/app/api/family/photos/route";
import { POST as markSeen } from "@/app/api/family/seen/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import type { FamilyRoom } from "@/worker/family-room";
import { env, photos, resetRooms, sockets } from "../../cloudflare-workers";
import { PHOTO } from "../../jpeg";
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
  const all = [GET, POST, DELETE, join, rename, setMember];
  const more = [react, takeBack, report, leaveReport, markSeen, block, unblock];
  const rest = [openPhoto, sendPhoto, deleteAccount, keepAccount];
  for (const handler of [...all, ...more, ...rest]) {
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

describe("answering a message", () => {
  it("keeps which message a reply answers, not what that one says", async () => {
    await write("parent", "Braai on Saturday?");
    const [asked] = (await view("child")).chat;
    const answer = { kind: "chat", text: "Yes!", replyTo: asked.id };
    expect((await call(POST, "child", "", answer)).status).toBe(201);
    const [, reply] = (await view("parent")).chat;
    expect(reply).toMatchObject({ text: "Yes!", replyTo: asked.id });
    for (const replyTo of ["", 5, "x".repeat(101)]) {
      const wrong = { ...answer, replyTo };
      expect((await call(POST, "child", "", wrong)).status).toBe(400);
    }
  });

  it("keeps one reaction from each person, who can take it back", async () => {
    await write("parent", "hello");
    const reactions = async () => (await view("parent")).chat[0].reactions;
    const messageId = (await view("child")).chat[0].id;
    for (const key of ["👍", "❤️"]) {
      const response = await call(react, "child", "", { messageId, key });
      expect(response.status).toBe(200);
    }
    expect(await reactions()).toEqual([{ by: "child", key: "❤️" }]);
    expect(
      (await call(react, "child", "", { messageId, key: "" })).status,
    ).toBe(400);
    await call(takeBack, "child", `?messageId=${messageId}`);
    expect(await reactions()).toEqual([]);

    await call(setMember, "parent", "", { id: "child", canWrite: false });
    const refused = await call(react, "child", "", { messageId, key: "👍" });
    expect(refused.status).toBe(403);
  });

  it("tells the others how far someone has read, without a reload", async () => {
    const screen = (userId: string, wantsNews: boolean) => ({
      send: jest.fn(),
      deserializeAttachment: () => ({ userId, wantsNews, typedAt: 0 }),
    });
    const [phone, tv] = [screen("parent", true), screen("parent", false)];
    await write("parent", "hello");
    const messageId = (await view("child")).chat[0].id;
    sockets.set("org_a", [phone, tv]);
    expect((await call(markSeen, "child", "", { messageId })).status).toBe(200);
    const seen = { by: "child", messageId, sequence: 1 };
    expect(phone.send.mock.calls).toEqual([[JSON.stringify({ seen })]]);
    expect(tv.send).not.toHaveBeenCalled();
    expect((await view("parent")).seen).toEqual([seen]);
    await write("parent", "newer");
    const latestId = (await view("child")).chat.at(-1)!.id;
    await call(markSeen, "child", "", { messageId: latestId });
    await call(markSeen, "child", "", { messageId });
    const latest = { by: "child", messageId: latestId, sequence: 2 };
    expect((await view("parent")).seen).toEqual([latest]);
    expect(phone.send.mock.calls.at(-1)).toEqual([
      JSON.stringify({ seen: latest }),
    ]);
    // A TV that nobody gave a name on hasn't read for anyone.
    expect((await call(markSeen, "newcomer", "", { messageId })).status).toBe(
      403,
    );
  });
});

describe("reporting a message", () => {
  const send = (who: string, id: string, kind = "chat") =>
    call(report, who, "", { kind, id });

  it.each(["chat", "notice"] as const)(
    "hides a %s for who reported it, and asks a parent to look",
    async (kind) => {
      const read = async (who: string) => {
        const room = await view(who);
        return kind === "chat" ? room.chat : room.notices;
      };
      await enter("newcomer");
      await write("newcomer", "something unkind", kind);
      const [{ id }] = await read("child");
      expect((await send("child", id, kind)).status).toBe(201);
      expect(await read("child")).toEqual([]);
      expect(await read("newcomer")).toHaveLength(1);
      // Neither who wrote it nor who reported it is told of the report.
      expect((await view("newcomer")).reports).toEqual([]);
      expect((await view("child")).reports).toEqual([]);
      expect((await view("parent")).reports).toEqual([
        { kind, messageId: id, author: "newcomer", by: ["Tari"] },
      ]);

      expect((await call(leaveReport, "child", `?id=${id}`)).status).toBe(403);
      await call(leaveReport, "parent", `?id=${id}`);
      expect((await view("parent")).reports).toEqual([]);
      expect(await read("child")).toEqual([]);
      expect(await read("newcomer")).toHaveLength(1);
    },
  );

  it("never shows a parent a report about their own message", async () => {
    await write("parent", "hello");
    const { id } = (await view("child")).chat[0];
    await send("child", id);
    expect((await view("parent")).reports).toEqual([]);
  });

  it("stays when the writer removes the message, not when a parent does", async () => {
    await enter("newcomer");
    for (const remover of ["newcomer", "parent"]) {
      await write("newcomer", "something unkind");
      const { id } = (await view("child")).chat[0];
      await send("child", id);
      await call(DELETE, remover, `?kind=chat&id=${id}`);
    }
    // The first one: a parent may still want to talk about it.
    expect((await view("parent")).reports).toHaveLength(1);
  });

  it("takes no report of their own message, or of one that isn't there", async () => {
    await write("child", "mine");
    const { id } = (await view("child")).chat[0];
    expect((await send("child", id)).status).toBe(403);
    expect((await send("stranger", id)).status).toBe(403);
    expect((await send("parent", "nothing")).status).toBe(403);
    expect((await send("parent", id, "other")).status).toBe(400);
  });
});

describe("blocking someone", () => {
  const send = (who: string, id: string) => call(block, who, "", { id });

  it("hides what they write and how they react, only for who blocked", async () => {
    await enter("newcomer");
    await write("newcomer", "something unkind");
    await write("newcomer", "on the board", "notice");
    await write("parent", "hello");
    const { chat } = await view("child");
    await call(react, "newcomer", "", { messageId: chat[1].id, key: "🎉" });
    expect((await send("child", "newcomer")).status).toBe(201);

    const child = await view("child");
    expect(child.chat).toMatchObject([{ text: "hello", reactions: [] }]);
    expect(child.notices).toEqual([]);
    expect(child.blocked).toEqual(["newcomer"]);
    expect((await view("parent")).chat).toHaveLength(2);

    await call(unblock, "child", "?id=newcomer");
    expect((await view("child")).chat).toHaveLength(2);
  });

  it("tells the parents, but neither the others nor whoever was blocked", async () => {
    await enter("newcomer");
    await send("child", "newcomer");
    expect((await view("parent")).blocks).toEqual([
      {
        by: { id: "child", name: "Tari" },
        person: { id: "newcomer", name: "newcomer" },
      },
    ]);
    const other = await view("newcomer");
    expect([other.blocks, other.blocked]).toEqual([[], []]);
    expect((await view("child")).blocks).toEqual([]);
  });

  it("lets a parent undo it, and nobody else", async () => {
    await enter("newcomer");
    await send("child", "newcomer");
    const undo = (who: string) => call(unblock, who, "?id=newcomer&by=child");
    expect((await undo("newcomer")).status).toBe(403);
    expect((await view("child")).blocked).toEqual(["newcomer"]);
    expect((await undo("parent")).status).toBe(200);
    expect((await view("child")).blocked).toEqual([]);
  });

  it("never tells a parent that they were blocked", async () => {
    await send("child", "parent");
    expect((await view("parent")).blocks).toEqual([]);
    const undo = await call(unblock, "parent", "?id=parent&by=child");
    expect(undo.status).toBe(403);
    expect((await view("child")).blocked).toEqual(["parent"]);
  });

  it("blocks nobody outside the family, and not themselves", async () => {
    for (const id of ["stranger", "child", "nobody"]) {
      expect((await send("child", id)).status).toBe(403);
    }
    expect((await call(block, "child", "", {})).status).toBe(400);
  });
});

describe("typing", () => {
  const typist = (userId: string, wantsNews = true) => {
    let screen = { userId, wantsNews, typedAt: 0 };
    return {
      send: jest.fn(),
      deserializeAttachment: () => screen,
      serializeAttachment: (next: typeof screen) => {
        screen = next;
      },
    };
  };

  it("tells the others who is writing, now and then", async () => {
    const [child, parent, tv] = [
      typist("child"),
      typist("parent"),
      typist("parent", false),
    ];
    sockets.set("org_a", [child, parent, tv]);
    const room = env.FAMILY_ROOM.getByName("org_a") as FamilyRoom;
    const type = (from: typeof child, message = "typing") =>
      room.webSocketMessage(from as never, message);
    type(child, "anything else");
    type(child);
    type(child);
    expect(parent.send.mock.calls).toEqual([['{"typing":"child"}']]);
    expect(child.send).not.toHaveBeenCalled();
    expect(tv.send).not.toHaveBeenCalled();

    later();
    await call(setMember, "parent", "", { id: "child", canWrite: false });
    parent.send.mockClear();
    type(child);
    expect(parent.send).not.toHaveBeenCalled();
  });
});

describe("photos", () => {
  const send = (who: string, file = PHOTO, text = "", replyTo?: string) => {
    const body = new FormData();
    body.set("photo", new Blob([file]), "photo.jpg");
    body.set("text", text);
    if (replyTo) body.set("replyTo", replyTo);
    return sendPhoto(
      new NextRequest("https://home.example/api/family/photos", {
        method: "POST",
        headers: { cookie: `family_access=${who}` },
        body,
      }),
    );
  };
  const open = (who: string, id: string) => call(openPhoto, who, `?id=${id}`);
  const allow = (who: string, id: string, canSendPhotos: boolean) =>
    call(setMember, who, "", { id, canSendPhotos });
  const room = () => env.FAMILY_ROOM.getByName("org_a") as FamilyRoom;
  const newest = async (who: string) => (await view(who)).chat.at(-1);

  it("shares one with the family, and with nobody else", async () => {
    await write("child", "Show me");
    const asked = await newest("child");
    expect((await send("parent", PHOTO, " Our dog ", asked?.id)).status).toBe(
      201,
    );
    const message = await newest("child");
    expect(message).toMatchObject({
      text: "Our dog",
      replyTo: asked?.id,
      photo: { width: 3, height: 2 },
    });
    const id = message?.photo?.id ?? "";
    // Where it is kept is for the server only.
    expect(JSON.stringify(await view("child"))).not.toContain(`org_a/${id}`);

    const shown = await open("child", id);
    expect(shown.headers.get("content-type")).toBe("image/jpeg");
    expect(shown.headers.get("cache-control")).toBe("private, no-cache");
    const bytes = new Uint8Array(await shown.arrayBuffer());
    expect(String.fromCharCode(...bytes)).not.toContain("GPS");

    expect((await open("stranger", id)).status).toBe(404);
    expect((await open("child", "")).status).toBe(404);
  });

  it("takes no photos in a chat that is locked between devices", async () => {
    process.env.SEALED_CHAT_ORGANIZATION_IDS = "org_a";
    try {
      expect((await view("parent")).me.canSendPhotos).toBe(false);
      expect((await send("parent")).status).toBe(403);
      expect(photos.size).toBe(0);
    } finally {
      delete process.env.SEALED_CHAT_ORGANIZATION_IDS;
    }
  });

  it("doesn't send the same photo to a device twice", async () => {
    await send("parent");
    const id = (await newest("child"))?.photo?.id ?? "";
    const etag = (await open("child", id)).headers.get("etag") ?? "";
    const again = await openPhoto(
      new NextRequest(`https://home.example/api/family/photos?id=${id}`, {
        headers: { cookie: "family_access=child", "if-none-match": etag },
      }),
    );
    expect(again.status).toBe(304);
  });

  it("lets a child send them only once a parent allows it", async () => {
    expect((await view("parent")).me.canSendPhotos).toBe(true);
    expect((await view("child")).me.canSendPhotos).toBe(false);
    expect((await send("child")).status).toBe(403);
    expect((await allow("child", "child", true)).status).toBe(403);
    expect(photos.size).toBe(0);

    expect((await allow("parent", "nobody", true)).status).toBe(403);
    expect((await allow("parent", "child", true)).status).toBe(200);
    expect((await view("child")).me.canSendPhotos).toBe(true);
    expect((await send("child")).status).toBe(201);

    await call(setMember, "parent", "", { id: "child", canWrite: false });
    expect((await view("child")).me.canSendPhotos).toBe(false);
    expect((await send("child")).status).toBe(403);
    await call(setMember, "parent", "", { id: "child", canWrite: true });
    await allow("parent", "child", false);
    expect((await send("child")).status).toBe(403);
  });

  it("takes only a real picture of a fair size", async () => {
    const page = new TextEncoder().encode("<script>alert(1)</script>");
    expect((await send("parent", page)).status).toBe(400);
    const large = new Uint8Array(5 * 1024 * 1024 + 1);
    expect((await send("parent", large)).status).toBe(413);
    expect((await send("parent", new Uint8Array(9_000_000))).status).toBe(413);
    expect((await call(sendPhoto, "parent", "", {})).status).toBe(400);
    expect((await send("parent", PHOTO, "a".repeat(2001))).status).toBe(400);
    expect(photos.size).toBe(0);
    expect((await view("parent")).chat).toEqual([]);
  });

  it("deletes the file when the message is removed", async () => {
    await send("parent");
    const message = await newest("parent");
    const id = message?.photo?.id ?? "";
    // A child can't remove someone else's.
    await call(DELETE, "child", `?kind=chat&id=${message?.id}`);
    expect((await open("parent", id)).status).toBe(200);

    await call(DELETE, "parent", `?kind=chat&id=${message?.id}`);
    expect((await open("parent", id)).status).toBe(404);
    const stuck = jest
      .spyOn(env.PHOTOS, "delete")
      .mockRejectedValueOnce(new Error("busy"));
    await expect(room().alarm()).rejects.toThrow("busy");
    stuck.mockRestore();
    expect(photos.size).toBe(1);
    await room().alarm();
    expect(photos.size).toBe(0);
  });

  it("hides one from whoever reports it", async () => {
    await send("parent");
    const message = await newest("child");
    const id = message?.photo?.id ?? "";
    await call(report, "child", "", { kind: "chat", id: message?.id });
    expect((await open("child", id)).status).toBe(404);
    expect((await open("parent", id)).status).toBe(200);
  });

  it("leaves no file behind when the message can't be sent", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation();
    const full = jest.spyOn(room(), "addPhoto").mockImplementation(() => {
      throw new Error("no room");
    });
    expect((await send("parent")).status).toBe(500);
    full.mockRestore();
    quiet.mockRestore();
    expect(photos.size).toBe(0);
    expect((await view("parent")).chat).toEqual([]);
  });
});

describe("deleting an account", () => {
  const DAY = 24 * 60 * 60_000;
  const send = env.EMAIL.send;
  const room = () =>
    env.FAMILY_ROOM.getByName("org_a") as unknown as FamilyRoom;
  const leaving = async (who: string) =>
    (await view(who)).leaving?.map(({ name }) => name);
  const subjects = () =>
    send.mock.calls.map(([email]) => (email as { subject: string }).subject);
  beforeEach(() => send.mockClear());

  it("tells us at once, then each week, then no more", async () => {
    expect((await call(deleteAccount, "child")).status).toBe(201);
    await call(deleteAccount, "child");
    await room().alarm();
    await room().alarm();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "hello@nyuchi.com",
        subject: expect.stringMatching(/^Delete an account by /),
        text: expect.stringMatching(
          /Name: Tari\nSign-in account: child\n.*org_a/,
        ),
      }),
    );
    for (let week = 1; week < 8; week += 1) {
      now += 7 * DAY;
      await room().alarm();
    }
    expect(subjects().slice(1)).toEqual(
      Array(4).fill(expect.stringMatching(/^Reminder: /)),
    );
  });

  it("tells the parents, but not the other children or themselves", async () => {
    await enter("mum-on-tv");
    await call(deleteAccount, "child");
    expect(await leaving("parent")).toEqual(["Tari"]);
    expect(await leaving("child")).toEqual([]);
    await call(deleteAccount, "parent");
    expect(await leaving("parent")).toEqual(["Tari"]);
    expect(await leaving("mum-on-tv")).toEqual(["Tari", "Mum"]);
  });

  it("tells us when someone changes their mind", async () => {
    await call(deleteAccount, "child");
    await room().alarm();
    await call(keepAccount, "child");
    expect(await leaving("parent")).toEqual([]);
    await room().alarm();
    now += 30 * DAY;
    await room().alarm();
    expect(subjects()).toEqual([
      expect.stringMatching(/^Delete an account/),
      expect.stringMatching(/^Don't delete this account/),
    ]);
    await call(deleteAccount, "child");
    await room().alarm();
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("tries again when the email doesn't go, and logs nobody", async () => {
    const said = jest.spyOn(console, "error").mockImplementation();
    send.mockRejectedValueOnce(new Error("down"));
    await call(deleteAccount, "child");
    await room().alarm();
    expect(JSON.stringify(said.mock.calls)).not.toMatch(/Tari|child/);
    said.mockRestore();
    now += 60 * 60_000;
    await room().alarm();
    expect(subjects().at(-1)).toMatch(/^Delete an account by /);
  });

  it("forgets nothing when they change their mind during the email", async () => {
    send.mockImplementationOnce(async () => {
      await call(keepAccount, "child");
      return {};
    });
    await call(deleteAccount, "child");
    await room().alarm();
    await room().alarm();
    expect(subjects().at(-1)).toMatch(/^Don't delete/);
  });

  it("works for someone who has no place in the family yet", async () => {
    expect((await call(deleteAccount, "newcomer")).status).toBe(201);
    await room().alarm();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
