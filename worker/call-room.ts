import {
  DurableObject,
  env as bindings,
  type DurableObjectState,
  type RoomSocket,
} from "cloudflare:workers";
import {
  MAX_NAME_LENGTH,
  MAX_PEOPLE,
  MAX_SCREENS,
  type CallRole,
  type ClientMessage,
  type PictureSize,
  type RoomMessage,
} from "@/lib/calls/protocol";
import { logger } from "@/lib/utils/logger";
import { FAMILY_HEADER, USER_HEADER } from "./family-room";
import { Realtime, type RealtimeEnv } from "./realtime";

/** Longest a call may run, so a forgotten iPad can't stay on for days. */
const MAX_CALL_MS = 4 * 60 * 60 * 1000;
const SWEEP_MS = 30_000;
/** Devices say hello every 10 seconds; this long without one means gone. */
const SILENT_MS = 45_000;
/** Longest message a device may send. A session description is about 10 KB. */
const MAX_MESSAGE = 64 * 1024;

/** The camera sends two pictures at once. Names sort best first for the SFU. */
export const RIDS: Record<PictureSize, string> = { large: "a", small: "b" };

/** Kept with each connection, so it survives while the room sleeps. */
interface Member {
  id: string;
  /** Whose device it is, and in which family. No other device is told. */
  userId: string;
  familyId: string;
  connectedAt: number;
  role?: CallRole;
  name: string;
  micOn: boolean;
  cameraOn: boolean;
  /** The SFU session this device sends to, and whether media has arrived. */
  sendSession?: string;
  live: boolean;
  /** The SFU session this device receives from. */
  receiveSession?: string;
  watching: { personId: string; mid: string; kind: "audio" | "video" }[];
}

/**
 * One family's call. There is one room per WorkOS organization, reached only
 * after the Worker has checked the sign-in, so families can't meet. It knows
 * who is on the call now and keeps nothing once they leave.
 */
export class CallRoom extends DurableObject {
  private readonly realtime: Realtime;
  /** The SFU accepts one change at a time per session. */
  private readonly queues = new WeakMap<RoomSocket, Promise<void>>();

  constructor(ctx: DurableObjectState, env: RealtimeEnv) {
    super(ctx, env);
    this.realtime = new Realtime(env);
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.save(server as RoomSocket, {
      id: crypto.randomUUID(),
      userId: request.headers.get(USER_HEADER) ?? "",
      familyId: request.headers.get(FAMILY_HEADER) ?? "",
      connectedAt: Date.now(),
      name: "",
      micOn: true,
      cameraOn: true,
      live: false,
      watching: [],
    });
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Who is on the call now, in the order they came, for those who aren't. */
  names(): string[] {
    return this.people(this.members()).map(({ member }) => member.name);
  }

  webSocketMessage(ws: RoomSocket, raw: string | ArrayBuffer) {
    const turn = (this.queues.get(ws) ?? Promise.resolve()).then(() =>
      this.handle(ws, raw).catch((error: unknown) => {
        logger.error("Call failed", error);
        this.refuse(ws, "unavailable");
      }),
    );
    this.queues.set(ws, turn);
    return turn;
  }

  webSocketClose(ws: RoomSocket) {
    this.announce(ws);
  }

  webSocketError(ws: RoomSocket) {
    this.announce(ws);
  }

  /** Lets go of devices that vanished, and ends a call left running. */
  async alarm() {
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const { connectedAt } = this.member(ws);
      const heard =
        this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ??
        connectedAt;
      if (now - connectedAt > MAX_CALL_MS) this.refuse(ws, "ended");
      else if (now - heard > SILENT_MS) {
        ws.close(1001, "No answer");
        this.announce(ws);
      }
    }
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(now + SWEEP_MS);
    }
  }

  private member(ws: RoomSocket): Member {
    return ws.deserializeAttachment() as Member;
  }

  private save(ws: RoomSocket, member: Member) {
    ws.serializeAttachment(member);
  }

  private update(ws: RoomSocket, change: Partial<Member>): Member {
    const member = { ...this.member(ws), ...change };
    this.save(ws, member);
    return member;
  }

  private send(ws: RoomSocket, message: RoomMessage) {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // It closed in the meantime.
    }
  }

  private refuse(
    ws: RoomSocket,
    reason: Extract<RoomMessage, { type: "refused" }>["reason"],
  ) {
    this.send(ws, { type: "refused", reason });
    ws.close(1000, reason);
    this.announce(ws);
  }

  private members(except?: RoomSocket) {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, member: this.member(ws) }))
      .filter(({ member }) => member.role);
  }

  private people(members: ReturnType<CallRoom["members"]>) {
    return members
      .filter(({ member }) => member.role === "person")
      .sort((a, b) => a.member.connectedAt - b.member.connectedAt);
  }

  /** Tells everyone who is on the call, leaving out a device that has gone. */
  private announce(gone?: RoomSocket) {
    const members = this.members(gone);
    const roster = {
      people: this.people(members).map(({ member }) => ({
        id: member.id,
        name: member.name,
        micOn: member.micOn,
        cameraOn: member.cameraOn,
        live: member.live,
      })),
      screens: members.filter(({ member }) => member.role === "screen").length,
    };
    for (const { ws } of members) this.send(ws, { type: "roster", roster });
  }

  private async handle(ws: RoomSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > MAX_MESSAGE) {
      ws.close(1009, "Message not accepted");
      return;
    }
    let message: ClientMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      ws.close(1007, "Message not understood");
      return;
    }
    const member = this.member(ws);
    if (message.type === "join") return this.join(ws, member, message);
    if (!member.role) return;

    switch (message.type) {
      case "publish":
        return this.publish(ws, member, message);
      case "published":
        if (!member.sendSession) return;
        this.update(ws, { live: true });
        return this.announce();
      case "state":
        this.update(ws, {
          micOn: message.micOn === true,
          cameraOn: message.cameraOn === true,
        });
        return this.announce();
      case "watch":
        return this.watch(ws, member, message);
      case "answer":
        if (!member.receiveSession) return;
        await this.realtime.answer(member.receiveSession, String(message.sdp));
        return this.send(ws, { type: "watch-done" });
      case "size":
        return this.resize(member, message.size);
    }
  }

  private async join(
    ws: RoomSocket,
    member: Member,
    message: Extract<ClientMessage, { type: "join" }>,
  ) {
    if (member.role) return;
    if (!this.realtime.configured) return this.refuse(ws, "unavailable");
    const role: CallRole = message.role === "screen" ? "screen" : "person";
    const already = this.members(ws).filter(
      (other) => other.member.role === role,
    ).length;
    if (already >= (role === "person" ? MAX_PEOPLE : MAX_SCREENS)) {
      return this.refuse(ws, "full");
    }
    const name =
      message.role === "person"
        ? String(message.name).trim().slice(0, MAX_NAME_LENGTH)
        : "";
    // Taken before anything is awaited, so two devices can't share the last.
    // Apps from before voice calls don't say, and always come with a camera.
    const cameraOn = message.role !== "person" || message.cameraOn !== false;
    this.update(ws, { role, name, cameraOn });
    const iceServers = await this.realtime.iceServers(MAX_CALL_MS / 1000);
    this.send(ws, { type: "joined", id: member.id, iceServers });
    this.announce();
    if (role === "person" && already === 0) await this.ring(member);
  }

  /** The first on the call: the family's phones say so. */
  private async ring({ familyId, userId }: Member) {
    if (!familyId) return;
    try {
      await bindings.FAMILY_ROOM.getByName(familyId).notify(
        { type: "call" },
        userId,
      );
    } catch (error) {
      // The call goes on, and the app shows it to whoever opens it.
      logger.error("Could not say that a call started", error);
    }
  }

  private async publish(
    ws: RoomSocket,
    member: Member,
    message: Extract<ClientMessage, { type: "publish" }>,
  ) {
    if (member.role !== "person" || member.sendSession) return;
    const sendSession = await this.realtime.newSession();
    const sdp = await this.realtime.publish(sendSession, String(message.sdp), [
      { mid: String(message.audioMid), trackName: "audio" },
      { mid: String(message.videoMid), trackName: "video" },
    ]);
    this.update(ws, { sendSession });
    this.send(ws, { type: "publish-answer", sdp });
  }

  /** Makes this device receive exactly these people, from this room only. */
  private async watch(
    ws: RoomSocket,
    member: Member,
    message: Extract<ClientMessage, { type: "watch" }>,
  ) {
    const wanted = new Set(
      Array.isArray(message.personIds) ? message.personIds : [],
    );
    const left = member.watching.filter(
      ({ personId }) => !wanted.has(personId),
    );
    let watching = member.watching.filter(({ personId }) =>
      wanted.has(personId),
    );
    if (member.receiveSession && left.length > 0) {
      await this.realtime.close(
        member.receiveSession,
        left.map(({ mid }) => mid),
      );
      this.update(ws, { watching });
    }

    const people = this.members(ws).filter(
      ({ member: other }) => other.live && wanted.has(other.id),
    );
    const personBySession = new Map(
      people.map(({ member: other }) => [other.sendSession!, other.id]),
    );
    const rid = RIDS[message.size] ?? RIDS.small;
    // A TV is silent: the phone in the room plays the sound, or everyone
    // would hear themselves back through its microphone.
    const kinds =
      member.role === "person"
        ? (["video", "audio"] as const)
        : (["video"] as const);
    const tracks = people.flatMap(({ member: other }) =>
      kinds
        .filter(
          (kind) =>
            // There is nothing to send of a camera that was never on.
            (kind === "audio" || other.cameraOn) &&
            !watching.some(
              (track) => track.personId === other.id && track.kind === kind,
            ),
        )
        .map((kind) => ({
          sessionId: other.sendSession!,
          trackName: kind,
          ...(kind === "video" && { rid }),
        })),
    );
    if (tracks.length === 0) return this.send(ws, { type: "watch-done" });

    const receiveSession =
      member.receiveSession ?? (await this.realtime.newSession());
    const pulled = await this.realtime.pull(receiveSession, tracks);
    const added = pulled.tracks.map(({ mid, sessionId, trackName }) => ({
      mid,
      personId: personBySession.get(sessionId)!,
      kind: trackName === "audio" ? ("audio" as const) : ("video" as const),
    }));
    if (added.length === 0 && !member.receiveSession) {
      // Browsers refuse an empty first offer, so start afresh next time.
      return this.send(ws, { type: "watch-done" });
    }
    watching = [...watching, ...added];
    this.update(ws, { receiveSession, watching });
    if (!pulled.sdp) return this.send(ws, { type: "watch-done" });
    // Even an offer with nobody new in it needs an answer before the next one.
    this.send(ws, {
      type: "watch-offer",
      sdp: pulled.sdp,
      tracks: added.map(({ mid, personId }) => ({ mid, personId })),
    });
  }

  private async resize(member: Member, size: PictureSize) {
    const mids = member.watching
      .filter(({ kind }) => kind === "video")
      .map(({ mid }) => mid);
    if (!member.receiveSession || mids.length === 0) return;
    await this.realtime.resize(
      member.receiveSession,
      mids,
      RIDS[size] ?? RIDS.small,
    );
  }
}
