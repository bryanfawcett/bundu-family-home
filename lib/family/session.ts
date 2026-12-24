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
  NoProfileError,
  RefusedError,
  startCircle,
  type UnsignedMessage,
} from "./campfire";
import type { FamilyRoomView, MessageKind } from "./messages";
import type { ParentStep, RoomState } from "@/worker/family-room";

const NO_PROFILE =
  "This account has no Mukoko profile yet. Make one in a Mukoko app with the same sign-in, then try again.";

export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

const room = (organizationId: string) =>
  env.FAMILY_ROOM.getByName(organizationId);

/** The signed-in person's own family, and nobody else's. */
class Family {
  private readonly userId: string;
  private readonly room;
  /** Null until a parent has started the family's circle. */
  private readonly campfire: Campfire | null;

  constructor(
    private readonly session: FamilySession,
    private readonly state: RoomState,
    private readonly accessToken: string,
  ) {
    this.userId = session.userId;
    this.room = room(session.organizationId);
    this.campfire =
      state.circleId === null ? null : this.campfireOf(state.circleId);
  }

  private campfireOf(circleId: string) {
    return new Campfire(circleId, this.userId, this.accessToken);
  }

  /** The family's campfire, for someone who should already be around it. */
  private get lit(): Campfire {
    if (!this.campfire) throw new RefusedError("No circle yet");
    return this.campfire;
  }

  private get me() {
    return this.state.members.find(({ userId }) => userId === this.userId);
  }

  async view(chatLimit: number): Promise<FamilyRoomView> {
    const waiting = this.state.waiting.find(({ id }) => id === this.userId);
    const place = await this.campfire?.membership();
    if (
      waiting &&
      (place?.joined || place?.isInvited) &&
      // A parent has let them in since they gave their name.
      (await this.join(waiting.name))
    ) {
      await this.announce();
      const state = await this.room.look();
      return new Family(this.session, state, this.accessToken).view(chatLimit);
    }
    await this.lookAfterParents(place?.role ?? null);
    const { me } = this;
    if (!place?.joined || !me) {
      return {
        me: {
          id: "",
          joined: false,
          isWaiting: waiting !== undefined,
          isGuardian: false,
          canWrite: false,
        },
        chat: [],
        hasEarlierChat: false,
        notices: [],
        circle: [],
        members: [],
        waiting: [],
      };
    }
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
        id: me.id,
        joined: true,
        isWaiting: false,
        isGuardian: place.isKeeper,
        canWrite: me.canWrite,
      },
      chat: chat.slice(0, chatLimit).reverse().map(sign),
      hasEarlierChat: chat.length > chatLimit,
      notices: notices.map(sign),
      circle: members.map(({ id, name }) => ({ id, name })),
      members: place.isKeeper
        ? members.map(({ id, name, canWrite }) => ({ id, name, canWrite }))
        : [],
      waiting: place.isKeeper ? this.state.waiting : [],
    };
  }

  /**
   * Joins the family under this name, or waits for a parent to allow it. The
   * first parent to do this starts the family's circle. Returns whether they
   * are in.
   */
  async join(name: string): Promise<boolean> {
    let { campfire } = this;
    if (!campfire && this.session.isGuardian) {
      const started = await startCircle(this.accessToken);
      campfire = this.campfireOf(await this.room.setCircle(started));
    }
    try {
      if (!campfire) throw new RefusedError("No circle yet");
      await this.room.setName(await campfire.join(), this.userId, name);
      return true;
    } catch (error) {
      if (!(error instanceof RefusedError) || error instanceof NoProfileError) {
        throw error;
      }
      await this.room.wait(this.userId, name);
      return false;
    }
  }

  /**
   * Everyone with the Guardian role in WorkOS looks after the circle, but only
   * someone who already does can give them that place. So a parent who has no
   * place yet is noted here, and the owner's or an admin's next look, on any of
   * their screens, lets them in and then gives it.
   */
  private async lookAfterParents(role: string | null) {
    const { parents } = this.state;
    const mine = parents.find(({ userId }) => userId === this.userId);
    if (role === null || role === "member" || role === "guest") {
      if (this.session.isGuardian && !mine) {
        await this.room.setParent(this.userId, "seen");
        await this.announce();
      }
      return;
    }
    // Nobody can give themselves a place, and they already have one.
    if (mine && mine.step !== "keeper") {
      await this.room.setParent(this.userId, "keeper");
    }
    if (role !== "owner" && role !== "admin") return;
    const theirs = role === "owner" ? "admin" : "moderator";
    for (const { userId, step } of parents) {
      if (userId === this.userId || step === "keeper") continue;
      try {
        await this.givePlace(userId, step, theirs);
      } catch (error) {
        // The messages matter more. The next look tries again.
        logger.error("Could not give a parent their place", error);
      }
    }
  }

  private async givePlace(
    userId: string,
    step: ParentStep,
    role: "admin" | "moderator",
  ) {
    const member = this.state.members.find((one) => one.userId === userId);
    if (member) {
      await this.unlessRefused(() => this.lit.setRole(member.id, role));
      await this.room.setParent(userId, "keeper");
      await this.announce();
    } else if (
      step === "seen" &&
      this.state.waiting.some(({ id }) => id === userId)
    ) {
      await this.unlessRefused(() => this.lit.invite(userId));
      await this.room.setParent(userId, "invited");
      await this.announce();
    }
  }

  /** The API's no is final: asking again on every look would not change it. */
  private async unlessRefused(act: () => Promise<void>) {
    try {
      await act();
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      logger.error("The servers API refused a parent their place", error);
    }
  }

  /** A parent lets in someone who is waiting. The API checks it's a parent. */
  async letIn(userId: string) {
    if (!this.state.waiting.some(({ id }) => id === userId)) {
      throw new RefusedError("Nobody like that is waiting");
    }
    await this.lit.invite(userId);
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
