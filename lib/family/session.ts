import { env } from "cloudflare:workers";
import { NextResponse, type NextRequest } from "next/server";
import { withApiHandler } from "@/lib/api/with-api-handler";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import {
  getAuthConfig,
  verifyAccessToken,
  type FamilySession,
} from "@/lib/auth/workos";
import { logger } from "@/lib/utils/logger";
import {
  Campfire,
  ConflictError,
  NoProfileError,
  RefusedError,
  takePlace,
  type UnsignedMessage,
} from "./campfire";
import type { FamilyRoomView, MessageKind } from "./messages";
import type { RoomState } from "@/worker/family-room";

const NO_PROFILE =
  "This account has no Mukoko profile yet. Make one in a Mukoko app with the same sign-in, then try again.";

const CANNOT_OPEN =
  "Your family's chat can't open yet. The fault is in the app, not in your account.";

export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * When each person's place was last checked against WorkOS. Someone who becomes
 * a parent, or leaves, is noticed within this long.
 */
const checked = new Map<string, number>();
const CHECK_EVERY_MS = 5 * 60_000;

const room = (organizationId: string) =>
  env.FAMILY_ROOM.getByName(organizationId);

/** What someone without a place in the family sees: nothing of it. */
const outsider = (isWaiting: boolean): FamilyRoomView => ({
  me: {
    id: "",
    joined: false,
    isWaiting,
    isGuardian: false,
    canWrite: false,
  },
  chat: [],
  hasEarlierChat: false,
  notices: [],
  circle: [],
  members: [],
});

/** The signed-in person's own family, and nobody else's. */
class Family {
  private readonly userId: string;
  private readonly room;
  /** Null until someone here has a place in the family's circle. */
  private readonly campfire: Campfire | null;

  constructor(
    private readonly session: FamilySession,
    private readonly state: RoomState,
    private readonly accessToken: string,
  ) {
    this.userId = session.userId;
    this.room = room(session.organizationId);
    this.campfire =
      state.circleId === null
        ? null
        : new Campfire(state.circleId, session.userId, accessToken);
  }

  /** The family's campfire, for someone who should already be around it. */
  private get lit(): Campfire {
    if (!this.campfire) throw new RefusedError("No circle yet");
    return this.campfire;
  }

  private get me() {
    return this.state.members.find(({ userIds }) =>
      userIds.includes(this.userId),
    );
  }

  async view(chatLimit: number): Promise<FamilyRoomView> {
    const waiting = this.state.waiting.find(
      ({ userId }) => userId === this.userId,
    );
    const last = checked.get(this.userId) ?? 0;
    // Everyone in the family's organization has a place, also on a TV, where
    // nobody types a name.
    if (
      waiting ||
      !this.state.placed.includes(this.userId) ||
      Date.now() - last > CHECK_EVERY_MS
    ) {
      try {
        const placed = await this.join(waiting?.name);
        if (waiting && placed) await this.announce();
      } catch (error) {
        if (!(error instanceof RefusedError)) throw error;
        // They are not in the family, so its messages aren't theirs to see.
        return outsider(false);
      }
      const state = await this.room.look();
      return new Family(this.session, state, this.accessToken).see(chatLimit);
    }
    return this.see(chatLimit);
  }

  private async see(chatLimit: number): Promise<FamilyRoomView> {
    const waiting = this.state.waiting.some(
      ({ userId }) => userId === this.userId,
    );
    const place = await this.campfire?.membership();
    const { me } = this;
    if (!place?.joined) return outsider(waiting);
    const [chat, notices] = await Promise.all([
      this.lit.chat(chatLimit + 1),
      this.lit.notices(),
    ]);
    const { members } = this.state;
    const names = new Map(members.map(({ id, name }) => [id, name]));
    const sign = ({ authorId, ...message }: UnsignedMessage) => ({
      ...message,
      author: { id: authorId, name: names.get(authorId) ?? "Someone" },
    });
    return {
      me: {
        id: me?.id ?? "",
        joined: !!me,
        isWaiting: false,
        isGuardian: !!me && place.isKeeper,
        canWrite: !!me?.canWrite,
      },
      chat: chat.slice(0, chatLimit).reverse().map(sign),
      hasEarlierChat: chat.length > chatLimit,
      notices: notices.map(sign),
      circle: members.map(({ id, name }) => ({ id, name })),
      members:
        me && place.isKeeper
          ? members.map(({ id, name, canWrite }) => ({ id, name, canWrite }))
          : [],
    };
  }

  /**
   * Takes their place in the family, under this name if they gave one. If a
   * parent has to open the family first, someone with a name waits for that.
   * Returns whether they are in.
   */
  async join(name?: string): Promise<boolean> {
    const place = await takePlace(
      this.accessToken,
      this.state.circleId,
      this.session.isGuardian,
    );
    checked.set(this.userId, Date.now());
    if (place) {
      await this.room.setCircle(place.circleId);
      await this.room.setPlace(place.personId, this.userId);
      if (name) await this.room.setName(place.personId, this.userId, name);
    } else if (name && !this.me) {
      await this.room.wait(this.userId, name);
    }
    return place !== null;
  }

  async post(kind: MessageKind, text: string) {
    if (!this.me?.canWrite) throw new RefusedError("Writing is off");
    await this.lit.say(kind, text);
  }

  remove(kind: MessageKind, messageId: string) {
    return this.lit.takeDown(kind, messageId);
  }

  async setCanWrite(memberId: string, canWrite: boolean) {
    const { isKeeper } = await this.lit.membership();
    if (!isKeeper || !(await this.room.setCanWrite(memberId, canWrite))) {
      throw new RefusedError("Only a parent of theirs can do this");
    }
  }

  /** Tells the family's screens to look again. */
  async announce() {
    try {
      await this.room.announce();
    } catch (error) {
      // The change is saved, and screens also look for themselves.
      logger.error("Could not tell a family's screens of a change", error);
    }
  }
}

/**
 * Runs a handler with the caller's own family. The family and the person come
 * from the verified sign-in, never from the request. `refusal` is what the
 * person reads when Campfire says they may not do this.
 */
export function withFamily(
  handler: (request: NextRequest, family: Family) => Promise<Response>,
  refusal = "You can't do that",
) {
  return withApiHandler(async (request) => {
    const config = getAuthConfig();
    // proxy.ts has already renewed an expired sign-in.
    const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
    const session =
      config && accessToken
        ? await verifyAccessToken(config, accessToken)
        : null;
    if (!config || !accessToken || !session) {
      return reply({ error: "Sign in to continue" }, 401);
    }
    const state = await room(session.organizationId).look();
    try {
      return await handler(request, new Family(session, state, accessToken));
    } catch (error) {
      if (error instanceof NoProfileError) {
        return reply({ error: NO_PROFILE }, 403);
      }
      if (error instanceof ConflictError) {
        logger.error("A family's circle could not be opened", error);
        return reply({ error: CANNOT_OPEN }, 503);
      }
      if (!(error instanceof RefusedError)) throw error;
      return reply({ error: refusal }, 403);
    }
  });
}

/** The request's JSON object, or an empty one when it isn't one. */
export async function readBody(
  request: NextRequest,
): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object"
    ? (body as Record<string, unknown>)
    : {};
}
