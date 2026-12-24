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
import { Campfire, RefusedError, type UnsignedMessage } from "./campfire";
import type { FamilyRoomView, MessageKind } from "./messages";

export function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** The signed-in person's own family, and nobody else's. */
class Family {
  private readonly userId: string;
  private readonly campfire: Campfire;
  private readonly room;

  constructor(
    { organizationId, userId }: FamilySession,
    circleId: string,
    accessToken: string,
  ) {
    this.userId = userId;
    this.campfire = new Campfire(circleId, userId, accessToken);
    this.room = env.FAMILY_ROOM.getByName(organizationId);
  }

  async view(chatLimit: number): Promise<FamilyRoomView> {
    const [{ joined, isKeeper }, members] = await Promise.all([
      this.campfire.membership(),
      this.room.members(),
    ]);
    const me = members.find(({ userId }) => userId === this.userId);
    if (!joined || !me) {
      return {
        me: { id: "", joined: false, isGuardian: false, canWrite: false },
        chat: [],
        hasEarlierChat: false,
        notices: [],
        circle: [],
        members: [],
      };
    }
    const [chat, notices] = await Promise.all([
      this.campfire.chat(chatLimit + 1),
      this.campfire.notices(),
    ]);
    const names = new Map(members.map(({ id, name }) => [id, name]));
    const sign = ({ authorId, ...message }: UnsignedMessage) => ({
      ...message,
      author: { id: authorId, name: names.get(authorId) ?? "Someone" },
    });
    return {
      me: {
        id: me.id,
        joined: true,
        isGuardian: isKeeper,
        canWrite: me.canWrite,
      },
      chat: chat.slice(0, chatLimit).reverse().map(sign),
      hasEarlierChat: chat.length > chatLimit,
      notices: notices.map(sign),
      circle: members.map(({ id, name }) => ({ id, name })),
      members: isKeeper
        ? members.map(({ id, name, canWrite }) => ({ id, name, canWrite }))
        : [],
    };
  }

  /** Agrees to be in the family a parent invited them to, under this name. */
  async join(name: string) {
    await this.room.setName(await this.campfire.join(), this.userId, name);
  }

  async post(kind: MessageKind, text: string) {
    const members = await this.room.members();
    const me = members.find(({ userId }) => userId === this.userId);
    if (!me?.canWrite) throw new RefusedError("Writing is off");
    await this.campfire.say(kind, text);
  }

  remove(kind: MessageKind, messageId: string) {
    return this.campfire.takeDown(kind, messageId);
  }

  async setCanWrite(memberId: string, canWrite: boolean) {
    const { isKeeper } = await this.campfire.membership();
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
    const circleId = config.circleIds.get(session.organizationId);
    if (!circleId) {
      throw new Error("This family has no circle in FAMILY_ORGANIZATION_IDS");
    }
    try {
      return await handler(request, new Family(session, circleId, accessToken));
    } catch (error) {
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
