/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as join } from "@/app/api/family/join/route";
import { POST as write } from "@/app/api/family/messages/route";
import { DELETE, PUT } from "@/app/api/family/notifications/route";
import type { FamilySession } from "@/lib/auth/workos";
import { isQuiet, NOTIFICATION_KINDS } from "@/lib/family/notifications";
import type { FamilyRoom } from "@/worker/family-room";
import { env, later, resetRooms } from "../../cloudflare-workers";
import { KEY, resetServersApi, sessions } from "../../servers-api";

const FAMILIES: Record<string, string> = {
  mum: "org_a",
  tari: "org_a",
  rudo: "org_a",
  stranger: "org_b",
};

jest.mock("@/lib/auth/workos", () => ({
  getAuthConfig: () => ({}),
  verifyAccessToken: async (
    _config: unknown,
    userId: string,
  ): Promise<FamilySession | null> =>
    FAMILIES[userId]
      ? {
          userId,
          organizationId: FAMILIES[userId],
          isGuardian: userId !== "tari" && userId !== "rudo",
        }
      : null,
}));

const NOON = Date.UTC(2026, 11, 25, 10);
const NIGHT = Date.UTC(2026, 11, 25, 22);
const MINUTE = 60_000;
let now = NOON;

interface Sent {
  to: string;
  body: string;
  channelId: string;
  interruptionLevel: string;
}
let sent: Sent[];
/** What Expo says of a phone, or of a notification it took earlier. */
let refused: string[];
let lost: string[];

const tokenOf = (who: string) => `ExponentPushToken[${who}-phone-1234]`;
type Handler = (request: NextRequest) => Promise<Response>;
const call = (handler: Handler, who: string, body: object) =>
  handler(
    new NextRequest("https://home.example/api/family", {
      method: "POST",
      headers: { cookie: `family_access=${who}` },
      body: JSON.stringify(body),
    }),
  );
const listen = (who: string, choices: object = {}) =>
  call(PUT, who, {
    token: tokenOf(who),
    kinds: NOTIFICATION_KINDS,
    quiet: { from: 20, to: 7 },
    timeZone: "Africa/Harare",
    ...choices,
  });
const roomOf = (id: string) =>
  env.FAMILY_ROOM.getByName(id) as unknown as FamilyRoom;
const say = async (who: string, message: object) => {
  sent = [];
  const response = await call(write, who, {
    kind: "chat",
    text: "Our secret",
    ...message,
  });
  expect(response.status).toBe(201);
  await Promise.all(later.splice(0));
  return sent;
};
const ring = async (who: string) => {
  sent = [];
  roomOf("org_a").notify({ type: "call" }, who);
  await Promise.all(later.splice(0));
  return sent;
};
const told = (messages: Sent[]) => messages.map(({ to }) => to);

beforeEach(async () => {
  now = NOON;
  refused = [];
  lost = [];
  jest.spyOn(Date, "now").mockImplementation(() => now);
  process.env.SERVERS_API_KEY = KEY;
  resetRooms();
  resetServersApi();
  sessions.clear();
  for (const [who, org] of Object.entries(FAMILIES)) {
    sessions.set(who, { org, isGuardian: who === "mum" || who === "stranger" });
  }
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.endsWith("getReceipts")) {
      const gone = {
        status: "error",
        details: { error: "DeviceNotRegistered" },
      };
      return Response.json({
        data: Object.fromEntries(
          body.ids.map((id: string) => [
            id,
            lost.some((token) => id.endsWith(token)) ? gone : { status: "ok" },
          ]),
        ),
      });
    }
    sent.push(...body);
    return Response.json({
      data: body.map(({ to }: Sent) =>
        refused.includes(to)
          ? { status: "error", details: { error: "DeviceNotRegistered" } }
          : { status: "ok", id: `${now}-${to}` },
      ),
    });
  }) as unknown as typeof fetch;
  for (const [who, name] of [
    ["mum", "Mum"],
    ["tari", "Tari"],
    ["rudo", "Rudo"],
    ["stranger", "Stranger"],
  ]) {
    await call(join, who, { name });
    expect((await listen(who)).status).toBe(200);
  }
});

it("tells the rest of the family who wrote, and never what", async () => {
  const messages = await say("tari", {});
  expect(told(messages).sort()).toEqual([tokenOf("mum"), tokenOf("rudo")]);
  expect(messages[0].body).toBe("Tari wrote in the chat");
  expect(JSON.stringify(messages)).not.toContain("secret");
});

it("tells someone that they were answered", async () => {
  await say("tari", {});
  const [{ id }] = await roomChat("mum");
  const messages = await say("mum", { replyTo: id });
  const bodies = Object.fromEntries(messages.map(({ to, body }) => [to, body]));
  expect(bodies).toEqual({
    [tokenOf("tari")]: "Mum answered you",
    [tokenOf("rudo")]: "Mum wrote in the chat",
  });
});

it("tells only what each phone asked for", async () => {
  await listen("rudo", { kinds: ["notices"] });
  expect(told(await say("tari", {}))).toEqual([tokenOf("mum")]);
  expect(told(await say("tari", { kind: "notice" }))).toHaveLength(2);
});

it("doesn't tell someone of a person they blocked", async () => {
  roomOf("org_a").setBlocked("rudo", "tari", true);
  expect(told(await say("tari", {}))).toEqual([tokenOf("mum")]);
  expect(told(await ring("tari"))).toEqual([tokenOf("mum")]);
});

it("makes no sound at night, and rings nobody for a call", async () => {
  now = NIGHT;
  const messages = await say("tari", {});
  expect(messages).toHaveLength(2);
  for (const message of messages) {
    expect(message).toMatchObject({
      channelId: "quiet",
      interruptionLevel: "passive",
    });
    expect(message).not.toHaveProperty("sound");
  }
  expect(await ring("tari")).toEqual([]);
});

it("makes a sound once while a chat is lively", async () => {
  const channels = async () =>
    (await say("tari", {})).map(({ channelId }) => channelId);
  expect(await channels()).toEqual(["messages", "messages"]);
  now += MINUTE;
  expect(await channels()).toEqual(["quiet", "quiet"]);
  now += 2 * MINUTE;
  expect(await channels()).toEqual(["messages", "messages"]);
});

it("says once that a call started", async () => {
  expect((await ring("rudo"))[0].body).toBe("Rudo started a call");
  now += MINUTE;
  expect(await ring("rudo")).toEqual([]);
  now += 5 * MINUTE;
  expect(await ring("rudo")).toHaveLength(2);
});

it("forgets a phone that the app was removed from", async () => {
  refused = [tokenOf("mum")];
  await say("tari", {});
  refused = [];
  expect(told(await say("tari", {}))).toEqual([tokenOf("rudo")]);
  lost = [tokenOf("rudo")];
  now += 16 * MINUTE;
  await roomOf("org_a").alarm();
  expect(await say("tari", {})).toEqual([]);
});

it("forgets a phone that is signed out, and people who left", async () => {
  await call(DELETE, "mum", { token: tokenOf("mum") });
  expect(told(await say("tari", {}))).toEqual([tokenOf("rudo")]);
  roomOf("org_a").setSharedNames([{ id: "tari", name: null }]);
  expect(await say("tari", {})).toEqual([]);
});

it("sends the message also when Expo can't be reached", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation();
  global.fetch = jest.fn().mockRejectedValue(new Error("down"));
  await say("tari", {});
  expect(await roomChat("mum")).toHaveLength(1);
  quiet.mockRestore();
});

it("keeps only what a phone can really be", async () => {
  expect((await listen("mum", { token: "https://evil.example" })).status).toBe(
    400,
  );
  expect((await listen("mum", { quiet: { from: 25, to: 7 } })).status).toBe(
    400,
  );
  expect((await listen("mum", { timeZone: "Mars/Base" })).status).toBe(400);
  expect((await listen("nobody")).status).toBe(401);
});

it("knows a quiet time by the phone's own clock", () => {
  const quiet = { from: 20, to: 7 };
  const at = (hour: number, timeZone: string) =>
    isQuiet({ quiet, timeZone }, Date.UTC(2026, 11, 25, hour));
  expect(at(18, "Africa/Harare")).toBe(true);
  expect(at(17, "Africa/Harare")).toBe(false);
  expect(at(5, "Africa/Harare")).toBe(false);
  expect(at(18, "Europe/London")).toBe(false);
  expect(
    isQuiet(
      { quiet: { from: 13, to: 14 }, timeZone: "UTC" },
      Date.UTC(2026, 0, 1, 13),
    ),
  ).toBe(true);
});

/** The chat as someone has it on their screen, newest last. */
async function roomChat(who: string): Promise<{ id: string }[]> {
  const { GET } = await import("@/app/api/family/messages/route");
  const response = await GET(
    new NextRequest("https://home.example/api/family", {
      headers: { cookie: `family_access=${who}` },
    }),
  );
  return (await response.json()).data.chat;
}
