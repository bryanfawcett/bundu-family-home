import { CallRoom } from "@/worker/call-room";

const mockRing = jest.fn();
jest.mock(
  "cloudflare:workers",
  () => ({
    env: {
      FAMILY_ROOM: {
        getByName: (family: string) => ({
          notify: async (event: object, userId: string) =>
            mockRing(family, event, userId),
        }),
      },
    },
    DurableObject: class {
      constructor(readonly ctx: unknown) {}
    },
  }),
  { virtual: true },
);

type Message = { type: string; [key: string]: unknown };

/** A connection as the room sees it. */
class FakeSocket {
  readyState = 1;
  heardAt: Date | null = null;
  readonly sent: Message[] = [];
  private attachment = "";
  constructor(id: string, connectedAt = Date.now()) {
    this.serializeAttachment({
      id,
      userId: `user-${id}`,
      familyId: "org_a",
      name: "",
      connectedAt,
      micOn: true,
      cameraOn: true,
      live: false,
      watching: [],
    });
  }
  send = (text: string) => void this.sent.push(JSON.parse(text));
  close = jest.fn(() => {
    this.readyState = 3;
  });
  serializeAttachment(value: unknown) {
    this.attachment = JSON.stringify(value);
  }
  deserializeAttachment() {
    return JSON.parse(this.attachment);
  }
  last = (type: string) => this.sent.filter((one) => one.type === type).at(-1);
}

const SECRETS = { REALTIME_APP_ID: "app", REALTIME_APP_SECRET: "app-secret" };

let calls: { path: string; body: { tracks?: Record<string, unknown>[] } }[];
/** Tracks that Cloudflare says aren't there yet. */
let notThereYet: string[];

function openRoom(env: object = SECRETS) {
  const sockets: FakeSocket[] = [];
  const room = new CallRoom(
    {
      getWebSockets: () => sockets.filter((ws) => ws.readyState === 1),
      setWebSocketAutoResponse: () => {},
      getWebSocketAutoResponseTimestamp: (ws: FakeSocket) => ws.heardAt,
      storage: { setAlarm: jest.fn(), getAlarm: async () => null },
    } as never,
    env as never,
  );
  const say = (ws: FakeSocket, message: object) =>
    room.webSocketMessage(ws as never, JSON.stringify(message));
  const enter = async (id: string, role: string, connectedAt?: number) => {
    const ws = new FakeSocket(id, connectedAt);
    sockets.push(ws);
    await say(ws, { type: "join", role, name: ` Name of ${id} ` });
    return ws;
  };
  const call = async (id: string) => {
    const ws = await enter(id, "person");
    await say(ws, {
      type: "publish",
      sdp: "v=0",
      audioMid: "0",
      videoMid: "1",
    });
    await say(ws, { type: "published" });
    return ws;
  };
  return { room, say, enter, call };
}

beforeEach(() => {
  calls = [];
  notThereYet = [];
  let sessions = 0;
  Object.assign(globalThis, {
    WebSocketRequestResponsePair: class {},
    WebSocket: { OPEN: 1 },
  });
  AbortSignal.timeout ??= () => new AbortController().signal;
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace("/v1/apps/app", "");
    const body = init.body ? JSON.parse(String(init.body)) : {};
    calls.push({ path, body });
    const tracks = body.tracks?.map(
      (track: { trackName: string }, index: number) =>
        notThereYet.includes(track.trackName)
          ? { ...track, mid: "", errorCode: "not_found_track_error" }
          : { mid: `${calls.length}-${index}`, ...track },
    );
    const result =
      path.endsWith("/new") && !body.tracks
        ? { sessionId: `session-${(sessions += 1)}` }
        : { tracks, sessionDescription: { type: "offer", sdp: "v=0" } };
    return { ok: true, json: async () => result };
  }) as unknown as typeof fetch;
});

const pulls = () =>
  calls
    .filter(({ body }) => body.tracks?.[0]?.location === "remote")
    .map(({ body }) => body.tracks!.map(({ trackName }) => trackName));

describe("a family's call", () => {
  it("tells the family's phones when the first person comes, not a TV", async () => {
    mockRing.mockClear();
    const { call, enter } = openRoom();
    await enter("tv", "screen");
    expect(mockRing).not.toHaveBeenCalled();
    await call("tino");
    await call("rudo");
    expect(mockRing.mock.calls).toEqual([
      ["org_a", { type: "call" }, "user-tino"],
    ]);
  });

  it("tells phones that a TV is showing them, and never sends sessions", async () => {
    const { call, enter } = openRoom();
    const phone = await call("tino");
    await enter("tv", "screen");
    expect(phone.last("roster")!.roster).toEqual({
      screens: 1,
      people: [
        {
          id: "tino",
          name: "Name of tino",
          micOn: true,
          cameraOn: true,
          live: true,
        },
      ],
    });
    expect(JSON.stringify(phone.sent)).not.toMatch(/session-|secret/);
  });

  it("gives a TV pictures without sound, and a phone both", async () => {
    const { call, enter, say } = openRoom();
    await call("tino");
    const rudo = await call("rudo");
    const tv = await enter("tv", "screen");
    await say(tv, { type: "watch", personIds: ["tino"], size: "large" });
    await say(rudo, { type: "watch", personIds: ["tino"], size: "large" });
    expect(pulls()).toEqual([["video"], ["video", "audio"]]);
  });

  it("asks for a picture only once a voice caller turns the camera on", async () => {
    const { call, enter, say } = openRoom();
    const tino = await call("tino");
    await say(tino, { type: "state", micOn: true, cameraOn: false });
    const rudo = await call("rudo");
    const tv = await enter("tv", "screen");
    const watch = { type: "watch", personIds: ["tino"], size: "large" };
    await say(rudo, watch);
    await say(tv, watch);
    expect(pulls()).toEqual([["audio"]]);
    await say(tino, { type: "state", micOn: true, cameraOn: true });
    await say(rudo, watch);
    await say(tv, watch);
    expect(pulls()).toEqual([["audio"], ["video"], ["video"]]);
  });

  it("shares nobody from outside the room", async () => {
    const here = openRoom();
    const elsewhere = openRoom();
    await elsewhere.call("stranger");
    const tv = await here.enter("tv", "screen");
    await here.say(tv, {
      type: "watch",
      personIds: ["stranger", "session-1"],
      size: "large",
    });
    expect(pulls()).toEqual([]);
    expect(tv.last("watch-done")).toBeDefined();
  });

  it("asks again only for what had not arrived", async () => {
    const { call, say } = openRoom();
    await call("tino");
    const rudo = await call("rudo");
    const watch = { type: "watch", personIds: ["tino"], size: "large" };
    notThereYet = ["audio"];
    await say(rudo, watch);
    expect(rudo.last("watch-offer")!.tracks).toHaveLength(1);
    notThereYet = [];
    await say(rudo, watch);
    await say(rudo, watch);
    expect(pulls()).toEqual([["video", "audio"], ["audio"]]);
  });

  it("starts afresh when nobody has arrived yet", async () => {
    const { call, enter, say } = openRoom();
    await call("tino");
    const tv = await enter("tv", "screen");
    const watch = { type: "watch", personIds: ["tino"], size: "large" };
    notThereYet = ["video"];
    await say(tv, watch);
    // An empty first offer would fail in a browser.
    expect(tv.last("watch-offer")).toBeUndefined();
    expect(tv.last("watch-done")).toBeDefined();
    notThereYet = [];
    await say(tv, watch);
    expect(tv.last("watch-offer")!.tracks).toHaveLength(1);
  });

  it("still offers when only a newcomer has not arrived", async () => {
    const { call, enter, say } = openRoom();
    await call("tino");
    const tv = await enter("tv", "screen");
    await say(tv, { type: "watch", personIds: ["tino"], size: "large" });
    await call("rudo");
    notThereYet = ["video"];
    await say(tv, {
      type: "watch",
      personIds: ["tino", "rudo"],
      size: "large",
    });
    expect(tv.last("watch-offer")!.tracks).toEqual([]);
  });

  it("names who is on the call to someone who isn't, without the TVs", async () => {
    const { room, enter } = openRoom();
    expect(room.names()).toEqual([]);
    await enter("tv", "screen", 1);
    await enter("rudo", "person", 3);
    const tino = await enter("tino", "person", 2);
    expect(room.names()).toEqual(["Name of tino", "Name of rudo"]);
    tino.close();
    expect(room.names()).toEqual(["Name of rudo"]);
  });

  it("turns away a thirteenth person", async () => {
    const { enter } = openRoom();
    for (let i = 0; i < 12; i += 1) await enter(`p${i}`, "person");
    const late = await enter("late", "person");
    expect(late.last("refused")).toMatchObject({ reason: "full" });
    expect(late.close).toHaveBeenCalled();
  });

  it("says so when calls are not set up", async () => {
    const { enter } = openRoom({});
    const phone = await enter("tino", "person");
    expect(phone.last("refused")).toMatchObject({ reason: "unavailable" });
  });

  it("lets go of silent devices and ends a call after four hours", async () => {
    const { room, enter } = openRoom();
    const now = Date.now();
    const awake = await enter("awake", "person", now - 60_000);
    awake.heardAt = new Date(now);
    const asleep = await enter("asleep", "person", now - 60_000);
    const forgotten = await enter("forgotten", "person", now - 5 * 3_600_000);
    forgotten.heardAt = new Date(now);
    await room.alarm();
    expect(awake.close).not.toHaveBeenCalled();
    expect(asleep.close).toHaveBeenCalled();
    expect(forgotten.last("refused")).toMatchObject({ reason: "ended" });
  });
});
