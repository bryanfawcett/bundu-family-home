/** @jest-environment node */
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { POST as change } from "@/app/api/family/devices/changes/route";
import { POST as start } from "@/app/api/family/devices/group/route";
import { GET as look, POST as ask } from "@/app/api/family/devices/route";
import { POST as join } from "@/app/api/family/join/route";
import { DELETE, GET, POST } from "@/app/api/family/messages/route";
import type { FamilySession } from "@/lib/auth/workos";
import type { FamilyRoomView } from "@/lib/family/messages";
import {
  SealedChat,
  type OpenedMessage,
  type SavedDevice,
  type SealServer,
} from "@/lib/family/sealed/chat";
import type { DeviceNews } from "@/lib/family/sealed/protocol";
import * as seal from "@/lib/family/sealed/wasm/family_seal";
import { resetRooms } from "../../cloudflare-workers";
import { appSeal } from "../../seal-app";
import { KEY, resetServersApi, sessions } from "../../servers-api";

const PEOPLE: Record<string, [organizationId: string, isGuardian?: boolean]> = {
  parent: ["org_a", true],
  aunt: ["org_a", true],
  child: ["org_a"],
  stranger: ["org_b", true],
};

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

// With the apps' copy too, every second device is an app, so that they and the
// website have to understand each other. CI does this in seal.yml.
const app = process.env.SEAL_APP && appSeal(process.env.SEAL_APP);
let made = 0;
afterAll(() => app && app.stop());

type Handler = (request: NextRequest) => Promise<Response>;

const call = (handler: Handler, who: string, query = "", body?: unknown) =>
  handler(
    new NextRequest(`https://home.example/api/family${query}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { cookie: `family_access=${who}` },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    }),
  );

async function data<T>(answer: Promise<Response>): Promise<T> {
  const response = await answer;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body.data;
}

/** What the server has, which is all that anyone outside the devices sees. */
const raw = (who: string) => data<FamilyRoomView>(call(GET, who));

class Device {
  saved: SavedDevice | undefined;
  opened = new Map<string, OpenedMessage>();
  /** The next answer to a change is lost, after the server took it. */
  losesAnswer = false;
  private last: Promise<unknown> = Promise.resolve();
  readonly server: SealServer = {
    look: (device, since) =>
      data<DeviceNews>(
        call(look, this.who, `/devices?device=${device}&since=${since}`),
      ),
    ask: (device, kind, keyPackage) =>
      data(call(ask, this.who, "/devices", { device, kind, keyPackage })),
    start: async (device, kind, group, instead) =>
      (
        await data<{ group: string }>(
          call(start, this.who, "/devices/group", {
            device,
            kind,
            group,
            instead,
          }),
        )
      ).group,
    change: async (body) => {
      const { taken } = await data<{ taken: boolean }>(
        call(change, this.who, "/devices/changes", body),
      );
      if (this.losesAnswer) {
        this.losesAnswer = false;
        throw new Error("no connection");
      }
      return taken;
    },
  };
  readonly chat: SealedChat;

  constructor(
    public who: string,
    kind: "phone" | "tv" = "phone",
  ) {
    made += 1;
    this.chat = new SealedChat({
      seal: app && made % 2 === 0 ? app.seal : seal,
      kind,
      server: this.server,
      newId: randomUUID,
      digest: async (text) => createHash("sha256").update(text).digest("hex"),
      alone: (run) => {
        const next = this.last.then(run);
        this.last = next.catch(() => undefined);
        return next;
      },
      store: {
        device: async () => this.saved && structuredClone(this.saved),
        opened: async () => new Map(this.opened),
        save: async (device, opened, gone = []) => {
          this.saved = structuredClone(device);
          for (const [key, text] of opened) this.opened.set(key, text);
          for (const key of gone) this.opened.delete(key);
        },
        forgetDevice: async () => {
          this.saved = undefined;
        },
        forgetAll: async () => {
          this.saved = undefined;
          this.opened.clear();
        },
      },
    });
  }

  async see() {
    const view = await raw(this.who);
    return this.chat.sync(view, view.sealedFor ?? "");
  }
  reads = async () => (await this.see()).view.chat.map(({ text }) => text);
  async write(text: string) {
    const sealed = await this.chat.write(text, this.who, !!PEOPLE[this.who][1]);
    await data(call(POST, this.who, "", { kind: "chat", text: sealed }));
  }
  async letsIn(...others: Device[]) {
    for (const other of others) await other.see();
    const { status } = await this.see();
    await this.chat.letIn(status.asking, this.who);
  }
}

const LOCKED = /can't be opened on this device/;

// The apps' copy goes by the real time, and keys are good from an hour before.
let now = Date.now() - 45 * 60_000;
beforeAll(() => {
  seal.initSync({
    module: readFileSync("lib/family/sealed/wasm/family_seal_bg.wasm"),
  });
});
beforeEach(async () => {
  jest.spyOn(Date, "now").mockImplementation(() => now);
  now += 6 * 60_000;
  process.env.SERVERS_API_KEY = KEY;
  process.env.SEALED_CHAT_ORGANIZATION_IDS = "org_x, org_a";
  resetRooms();
  resetServersApi();
  sessions.clear();
  for (const [who, [org, isGuardian = false]] of Object.entries(PEOPLE)) {
    sessions.set(who, { org, isGuardian });
  }
  await raw("parent");
  for (const who of Object.keys(PEOPLE)) {
    expect((await call(join, who, "", { name: who })).status).toBeLessThan(300);
  }
});
afterEach(() => {
  delete process.env.SEALED_CHAT_ORGANIZATION_IDS;
});

it("sends messages that the family can read and the server can't", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  expect((await tari.see()).status).toMatchObject({
    isIn: false,
    isStarted: false,
    code: null,
  });
  await mum.see();
  const { status } = await tari.see();
  const [asking] = (await mum.see()).status.asking;
  expect(asking).toMatchObject({ person: "child", kind: "phone" });
  expect(asking.code).toBe(status.code);

  await mum.letsIn(tari);
  await tari.see();
  await tari.write("Can we swim on Saturday?");
  await mum.write("Yes!");
  const both = ["Can we swim on Saturday?", "Yes!"];
  expect(await mum.reads()).toEqual(both);
  expect(await tari.reads()).toEqual(both);
  // Again, although the keys of those messages are used up.
  expect(await tari.reads()).toEqual(both);
  for (const { text } of (await raw("child")).chat) {
    expect(text).toMatch(/^sealed1\./);
  }
  const [a, b] = [await mum.see(), await tari.see()];
  expect(a.status.familyCode).toBe(b.status.familyCode);
});

it("keeps old messages from a new device, and new ones from an old one", async () => {
  const [mum, tari, tv] = [
    new Device("parent"),
    new Device("child"),
    new Device("parent", "tv"),
  ];
  await mum.see();
  await mum.write("before");
  await mum.letsIn(tari, tv);
  // Written before Tari's device has heard that it is in.
  await mum.write("after");
  expect(await tari.reads()).toEqual([expect.stringMatching(LOCKED), "after"]);
  expect(await tv.reads()).toEqual([expect.stringMatching(LOCKED), "after"]);

  const { devices } = (await mum.see()).status;
  expect(devices).toHaveLength(3);
  await mum.chat.takeOut(
    devices.filter(({ person }) => person === "child"),
    "parent",
  );
  await mum.write("later");
  expect(await tv.reads()).toContain("later");
  const { view, status } = await tari.see();
  expect(status).toMatchObject({ isIn: false, isOut: true });
  expect(view.chat[1].text).toBe("after");
  expect(view.chat[2]).toMatchObject({ seal: "locked" });
  await expect(tari.write("still here")).rejects.toThrow(
    "A parent took this device out",
  );

  await tari.chat.askAgain();
  await mum.letsIn(tari);
  await mum.write("welcome back");
  expect((await tari.reads()).at(-1)).toBe("welcome back");
});

it("goes on after a change whose answer was lost", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  await mum.see();
  mum.losesAnswer = true;
  await expect(mum.letsIn(tari)).rejects.toThrow("no connection");
  await mum.write("hello");
  expect(await tari.reads()).toEqual(["hello"]);
  expect((await mum.see()).status.asking).toEqual([]);
});

it("lets two parents change the devices at the same moment", async () => {
  const [mum, aunt] = [new Device("parent"), new Device("aunt")];
  await mum.see();
  await mum.letsIn(aunt);
  await aunt.see();
  const [tari, tv] = [new Device("child"), new Device("parent", "tv")];
  await tari.see();
  await tv.see();
  const { asking } = (await mum.see()).status;
  await aunt.see();
  await Promise.all([
    mum.chat.letIn([asking[0]], "parent"),
    aunt.chat.letIn([asking[1]], "aunt"),
  ]);
  await aunt.write("everyone?");
  for (const device of [mum, tari, tv]) {
    expect(await device.reads()).toEqual(["everyone?"]);
  }
});

it("starts one group when two parents come first together", async () => {
  const [mum, aunt] = [new Device("parent"), new Device("aunt")];
  await Promise.all([mum.see(), aunt.see()]);
  const isIn = [(await mum.see()).status.isIn, (await aunt.see()).status.isIn];
  expect(isIn.filter(Boolean)).toHaveLength(1);
});

it("starts over when no parent's device is left", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  await mum.see();
  await mum.letsIn(tari);
  await mum.write("old");
  expect(await tari.reads()).toEqual(["old"]);
  const newPhone = new Device("parent");
  await newPhone.see();
  await newPhone.chat.startOver("parent");
  await newPhone.letsIn(tari);
  await newPhone.write("new");
  // What Tari's device had read stays there.
  expect(await tari.reads()).toEqual(["old", "new"]);
  expect(await newPhone.reads()).toEqual([
    expect.stringMatching(LOCKED),
    "new",
  ]);
});

it("never lets a TV go first, because it can't compare codes", async () => {
  const tv = new Device("parent", "tv");
  expect((await tv.see()).status).toMatchObject({
    isIn: false,
    isStarted: false,
  });
});

it("believes the lock, not the server, about who wrote a message", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  await mum.see();
  await mum.letsIn(tari);
  await mum.write("hello");
  const view = await raw("child");
  view.chat[0].author = { id: "aunt", name: "aunt" };
  view.chat.push({ ...view.chat[0], id: "2", text: "made up by the server" });
  const { chat } = (await tari.chat.sync(view, "child")).view;
  expect(chat[0]).toMatchObject({ seal: "locked" });
  expect(chat[1]).toMatchObject({ seal: "plain" });
});

it("doesn't offer a device whose keys belong to someone else", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  await mum.see();
  await tari.see();
  await tari.server.ask(
    randomUUID(),
    "phone",
    Buffer.from(tari.saved!.keyPackage!).toString("base64"),
  );
  expect((await mum.see()).status.asking).toHaveLength(1);
});

it("forgets the text of a message that was taken down", async () => {
  const mum = new Device("parent");
  await mum.see();
  await mum.write("oops");
  await mum.write("fine");
  await mum.see();
  const [{ id }] = (await raw("parent")).chat;
  await call(DELETE, "parent", `/messages?kind=chat&id=${id}`);
  await mum.see();
  expect([...mum.opened.values()].map(({ text }) => text)).toEqual(["fine"]);
});

it("keeps nothing for the next person who uses the device", async () => {
  const phone = new Device("parent");
  await phone.see();
  await phone.write("for parents");
  phone.who = "child";
  const { status, view } = await phone.see();
  expect(status).toMatchObject({ isIn: false, me: { person: "child" } });
  expect(view.chat[0]).toMatchObject({ seal: "locked" });
  expect(phone.opened.size).toBe(0);
});

it("takes changes from parents only, and nothing from another family", async () => {
  const [mum, tari] = [new Device("parent"), new Device("child")];
  await mum.see();
  await tari.see();
  const body = {
    group: mum.saved!.group,
    epoch: 0,
    commit: "AAAA",
    welcome: null,
    added: [],
    removed: [],
  };
  expect((await call(change, "child", "/devices/changes", body)).status).toBe(
    403,
  );
  const group = { device: randomUUID(), kind: "phone", group: randomUUID() };
  expect((await call(start, "child", "/devices/group", group)).status).toBe(
    403,
  );
  await new Device("aunt").see();
  const seen = (await tari.see()).status;
  expect([...seen.asking, ...seen.devices].map(({ person }) => person)).toEqual(
    ["child"],
  );
  // The stranger's own family doesn't have this switched on.
  expect(
    (await call(change, "stranger", "/devices/changes", body)).status,
  ).toBe(403);
});

it("refuses a readable chat message, and leaves the board readable", async () => {
  const write = (who: string, kind: string) =>
    call(POST, who, "", { kind, text: "hello" });
  expect((await write("child", "chat")).status).toBe(400);
  expect((await write("child", "notice")).status).toBe(201);
  // Nothing changes for a family without it.
  expect((await write("stranger", "chat")).status).toBe(201);
  expect((await raw("stranger")).sealedFor).toBeNull();
});
