import { env } from "cloudflare:workers";
import type { NextRequest } from "next/server";
import { reply } from "@/lib/api/reply";
import { withSignIn } from "@/lib/auth/with-sign-in";
import type { FamilySession } from "@/lib/auth/workos";
import { logger } from "@/lib/utils/logger";
import {
  Campfire,
  changeOwnName,
  ConflictError,
  NoProfileError,
  RefusedError,
  takePlace,
  type NamedPerson,
  type UnsignedMessage,
} from "./campfire";
import { cleanJpeg } from "./jpeg";
import {
  CHAT_PAGE,
  MAX_CHAT,
  PHOTO_TEXT,
  type FamilyRoomView,
  type LiveNews,
  type MessageKind,
} from "./messages";
import type { FamilyEvent, PushDevice } from "./notifications";
import { isSealedFamily } from "./sealed/server";
import { usualShares, type FamilyShares } from "@/lib/signage/shares";
import { realName } from "./names";
import type { RoomState } from "@/worker/family-room";

const NO_PROFILE =
  "This account has no Mukoko profile yet. Make one in a Mukoko app with the same sign-in, then try again.";

const CANNOT_OPEN =
  "Your family's chat can't open yet. The fault is in the app, not in your account.";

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
  sealedFor: null,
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
export class Family {
  readonly organizationId: string;
  private readonly userId: string;
  private readonly room;
  /** Null until someone here has a place in the family's circle. */
  private readonly campfire: Campfire | null;

  constructor(
    private readonly session: FamilySession,
    private readonly state: RoomState,
    private readonly accessToken: string,
  ) {
    this.organizationId = session.organizationId;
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
    const [chat, notices, seen] = await Promise.all([
      this.lit.chat(chatLimit + 1),
      this.lit.notices(),
      this.lit.seen(),
    ]);
    const { members } = this.state;
    const names = new Map(
      [...members, ...this.state.names].map(({ id, name }) => [id, name]),
    );
    const sign = ({ authorId, ...message }: UnsignedMessage) => ({
      ...message,
      author: { id: authorId, name: names.get(authorId) ?? "Someone" },
    });
    const { reports, blocks } = this.state;
    const blocked = blocks
      .filter(({ by }) => by === me?.id)
      .map(({ person }) => person);
    const shown = ({ id, authorId }: UnsignedMessage) =>
      !this.isReported(id) && !blocked.includes(authorId);
    const withoutBlocked = ({ reactions, ...message }: UnsignedMessage) => ({
      ...message,
      ...(reactions && {
        reactions: reactions.filter(({ by }) => !blocked.includes(by)),
      }),
    });
    const isGuardian = !!me && place.isKeeper;
    const photos = new Map(
      this.state.photos.map(({ messageId, id, width, height }) => [
        messageId,
        { id, width, height },
      ]),
    );
    const withPhoto = (message: UnsignedMessage) => {
      const photo = photos.get(message.id);
      return photo ? { ...message, photo } : message;
    };
    return {
      sealedFor: isSealedFamily(this.organizationId)
        ? ((await this.room.personOf(this.userId)) ?? "")
        : null,
      me: {
        id: me?.id ?? "",
        joined: !!me,
        isWaiting: false,
        isGuardian,
        canWrite: !!me?.canWrite,
        canSendPhotos:
          !isSealedFamily(this.organizationId) &&
          !!me?.canWrite &&
          (isGuardian || me.canSendPhotos),
      },
      chat: chat
        .slice(0, chatLimit)
        .filter(shown)
        .reverse()
        .map(withoutBlocked)
        .map(withPhoto)
        .map(sign),
      hasEarlierChat: chat.length > chatLimit,
      notices: notices.filter(shown).map(sign),
      circle: members.map(({ id, name }) => ({ id, name })),
      members: isGuardian
        ? members.map(({ id, name, canWrite, canSendPhotos }) => ({
            id,
            name,
            canWrite,
            canSendPhotos,
          }))
        : [],
      seen,
      blocked,
      // Nor that someone blocked them, or whom they blocked themselves.
      blocks: isGuardian
        ? blocks
            .filter(({ by, person }) => by !== me.id && person !== me.id)
            .map(({ by, person }) => ({
              by: { id: by, name: names.get(by) ?? "Someone" },
              person: { id: person, name: names.get(person) ?? "Someone" },
            }))
        : [],
      // A parent isn't told who reported what they wrote themselves.
      reports: isGuardian
        ? [
            ...Map.groupBy(
              reports.filter(
                ({ settled, authorId }) => !settled && authorId !== me.id,
              ),
              ({ messageId }) => messageId,
            ).values(),
          ].map((same) => ({
            kind: same[0].kind,
            messageId: same[0].messageId,
            author: names.get(same[0].authorId) ?? "Someone",
            by: same.map(({ by }) => names.get(by) ?? "Someone"),
          }))
        : [],
      leaving: isGuardian ? this.leaving() : [],
    };
  }

  /** The others who asked us to delete their account and are still here. */
  private leaving() {
    const { deletions, members, names } = this.state;
    return deletions.flatMap(({ userId, askedAt }) => {
      const member = members.find(({ userIds }) => userIds.includes(userId));
      const isHere = names.some(({ id }) => id === member?.id);
      if (!member || !isHere || userId === this.userId) return [];
      return [{ id: member.id, name: member.name, askedAt }];
    });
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
      if (place.people)
        await this.shareNames(place.personId, place.people, name);
      if (name) await this.room.setName(place.personId, this.userId, name);
    } else if (name && !this.me) {
      await this.room.wait(this.userId, name);
    }
    return place !== null;
  }

  /** Who they are in Mukoko, for someone with a place in the circle. */
  async place(): Promise<{ person: string; isKeeper: boolean }> {
    const [person, { joined, isKeeper }] = await Promise.all([
      this.room.personOf(this.userId),
      this.lit.membership(),
    ]);
    if (!person || !joined) throw new RefusedError("Not in the family");
    return { person, isKeeper };
  }

  /**
   * Shows people by the name every Mukoko app has for them. Someone without one
   * there gives it the name they typed here, now or earlier; a name that is
   * already there is never replaced this way.
   */
  private async shareNames(
    personId: string,
    people: NamedPerson[],
    typed?: string,
  ) {
    await this.room.setSharedNames(people);
    const mine = people.find(({ id }) => id === personId);
    const here =
      typed ?? this.state.members.find(({ id }) => id === personId)?.name;
    const name = realName(here);
    if (!mine || mine.name || !name) return;
    try {
      const saved = await changeOwnName(this.accessToken, name);
      await this.room.setSharedName(saved.id, saved.name);
    } catch (error) {
      // They keep the name they have here, and it is tried again later.
      logger.error("Could not share someone's name with Mukoko", error);
    }
  }

  /** Their name from now on, here and in every Mukoko app. */
  async rename(name: string) {
    const saved = await changeOwnName(this.accessToken, name);
    await this.room.setSharedName(saved.id, saved.name);
  }

  private get writer() {
    if (!this.me?.canWrite) throw new RefusedError("Writing is off");
    return this.lit;
  }

  async post(kind: MessageKind, text: string, replyTo?: string) {
    await this.writer.say(kind, text, replyTo);
    await this.notify(
      kind === "notice" ? { type: "notice" } : await this.message(replyTo),
    );
  }

  /** What to tell phones of a chat message: whom it answers, not what it says. */
  private async message(replyTo?: string, isPhoto = false) {
    const event: FamilyEvent = { type: "message", isPhoto };
    if (!replyTo) return event;
    try {
      const recent = await this.lit.chat(CHAT_PAGE);
      const answered = recent.find(({ id }) => id === replyTo);
      return { ...event, repliesTo: answered?.authorId };
    } catch (error) {
      // It is sent. The person it answers hears of it as of any message.
      logger.error("Could not see whom a message answers", error);
      return event;
    }
  }

  private async notify(event: FamilyEvent) {
    try {
      await this.room.notify(event, this.userId);
    } catch (error) {
      logger.error("Could not tell a family's phones of a message", error);
    }
  }

  /** This phone or tablet is told of what happens in the family from now on. */
  async saveDevice(device: PushDevice) {
    const { person } = await this.place();
    await this.room.savePhone(person, device);
  }

  /** The token is a secret that only the phone itself has. */
  async removeDevice(token: string) {
    await this.room.removePhone(token);
  }

  /**
   * Sends a photo to the chat. Returns false when it isn't a picture. Only the
   * family's own room knows where it is kept, and no link leads there.
   */
  async sendPhoto(
    file: Uint8Array,
    caption: string | null,
    replyTo?: string,
  ): Promise<boolean> {
    // Photos are not sealed yet, so a sealed chat can't have any.
    if (isSealedFamily(this.organizationId)) {
      throw new RefusedError("Photos are off");
    }
    const { writer } = this;
    if (!this.me?.canSendPhotos && !(await writer.membership()).isKeeper) {
      throw new RefusedError("Photos are off");
    }
    const photo = cleanJpeg(file);
    if (!photo) return false;
    const id = crypto.randomUUID();
    const key = `${this.session.organizationId}/${id}`;
    await env.PHOTOS.put(key, photo.bytes, {
      httpMetadata: { contentType: "image/jpeg" },
    });
    let messageId: string | undefined;
    try {
      messageId = await writer.say("chat", caption ?? PHOTO_TEXT, replyTo);
      const { width, height } = photo;
      await this.room.addPhoto({ id, messageId, key, width, height });
    } catch (error) {
      // No photo may be left behind that nobody can see or remove.
      await env.PHOTOS.delete(key);
      if (messageId) await writer.takeDown("chat", messageId);
      throw error;
    }
    await this.notify(await this.message(replyTo, true));
    return true;
  }

  /** A photo's bytes, for someone who is in the family at this moment. */
  async photo(id: string) {
    const found = this.state.photos.find((photo) => photo.id === id);
    if (!found || this.isReported(found.messageId)) return null;
    if (!(await this.lit.membership()).joined) return null;
    return env.PHOTOS.get(found.key);
  }

  /** Whether this person reported it, and so doesn't see it any more. */
  private isReported = (messageId: string) =>
    this.state.reports.some(
      (report) => report.messageId === messageId && report.by === this.me?.id,
    );

  /** Their one reaction to a chat message. Null takes it back. */
  async react(messageId: string, key: string | null) {
    await this.writer.react(messageId, key);
  }

  /** They have had this chat message, and all before it, on their screen. */
  async seen(messageId: string) {
    if (!this.me) throw new RefusedError("They gave no name");
    // Broadcast the actual boundary the shared Campfire service accepted,
    // not the requested ID from a potentially stale device.
    const seen = await this.lit.markSeen(messageId);
    await this.tell({ seen });
  }

  async remove(kind: MessageKind, messageId: string) {
    const reported = this.state.reports.some(
      (report) => report.messageId === messageId && !report.settled,
    );
    await this.lit.takeDown(kind, messageId);
    if (kind === "chat") await this.room.removePhoto(messageId);
    // Once a parent has taken it down, there is nothing left to look at. One
    // that its writer removes stays on the parents' list.
    if (reported && (await this.lit.membership()).isKeeper) {
      await this.room.settleReport(messageId);
    }
  }

  /**
   * Hides a message for this person and asks the parents to look at it. Only
   * who, which message and whose it is are kept, never what it says.
   */
  async report(kind: MessageKind, messageId: string) {
    if (!this.me) throw new RefusedError("They gave no name");
    const messages = await (kind === "chat"
      ? this.lit.chat(MAX_CHAT)
      : this.lit.notices());
    const message = messages.find(({ id }) => id === messageId);
    if (!message || message.authorId === this.me.id) {
      throw new RefusedError("Not a message to report");
    }
    await this.room.report(kind, messageId, message.authorId, this.me.id);
  }

  /** This person sees nothing more of what that one writes. */
  async block(memberId: string) {
    const { me } = this;
    const isMember = this.state.members.some(({ id }) => id === memberId);
    if (!me || !isMember || memberId === me.id) {
      throw new RefusedError("Not someone to block");
    }
    await this.room.setBlocked(me.id, memberId, true);
  }

  /** Undoes a block of their own or, for a parent, one that `by` made. */
  async unblock(memberId: string, by?: string) {
    const { me } = this;
    if (!me) throw new RefusedError("They gave no name");
    if (by && by !== me.id) {
      await this.checkIsParent();
      // Nobody tells a parent that they were blocked, so this doesn't either.
      if (memberId === me.id) throw new RefusedError("Not theirs to undo");
    }
    await this.room.setBlocked(by ?? me.id, memberId, false);
  }

  /** A parent has looked at it and leaves it where it is. */
  async settleReport(messageId: string) {
    await this.checkIsParent();
    await this.room.settleReport(messageId);
  }

  async setCanWrite(memberId: string, canWrite: boolean) {
    await this.checkIsParent();
    if (!(await this.room.setCanWrite(memberId, canWrite))) {
      throw new RefusedError("Not in this family");
    }
  }

  /** A parent lets someone send photos, or stops it. */
  async setCanSendPhotos(memberId: string, canSendPhotos: boolean) {
    await this.checkIsParent();
    if (!(await this.room.setCanSendPhotos(memberId, canSendPhotos))) {
      throw new RefusedError("Not in this family");
    }
  }

  /** The shares the family follows, on every screen it has. */
  async shares(): Promise<FamilyShares> {
    const [chosen, canChange] = await Promise.all([
      this.room.shares(),
      this.isParent(),
    ]);
    return {
      symbols: chosen ?? usualShares(),
      isUsual: chosen === null,
      canChange,
    };
  }

  /** A parent chooses them. Null goes back to the usual ones. */
  async setShares(symbols: string[] | null) {
    await this.checkIsParent();
    await this.room.setShares(symbols);
  }

  /** Until the family has a circle, WorkOS is all there is to go by. */
  private async isParent() {
    if (!this.campfire) return this.session.isGuardian;
    return (await this.campfire.membership()).isKeeper;
  }

  private async checkIsParent() {
    if (!(await this.isParent()))
      throw new RefusedError("Only a parent can do this");
  }

  private async tell(news: LiveNews) {
    try {
      await this.room.tell(news);
    } catch (error) {
      // Screens find out for themselves when they next load the room.
      logger.error("Could not pass on a family's news", error);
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
  return withSignIn(async (request, { session, accessToken }) => {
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
