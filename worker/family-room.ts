import {
  DurableObject,
  env,
  type DurableObjectState,
  type RoomSocket,
} from "cloudflare:workers";
import {
  TYPING,
  TYPING_EVERY_MS,
  type FamilyMember,
  type LiveNews,
  type MessageKind,
  type Photo,
} from "@/lib/family/messages";
import type { FamilyEvent, PushDevice } from "@/lib/family/notifications";
import { logger } from "@/lib/utils/logger";
import { Deletions, type Deletion } from "./deletions";
import { PushDevices, RECEIPTS_AFTER_MS } from "./push";

/** Says whose connection it is. Set by the Worker, never by the browser. */
export const USER_HEADER = "X-Family-User";
/** Says which family's room it is. Set by the Worker too. */
export const FAMILY_HEADER = "X-Family-Organization";

/** What the room remembers of a connection. */
interface Screen {
  userId: string;
  /** It also wants LiveNews. */
  wantsNews: boolean;
  typedAt: number;
}

/** `id` is the person in Mukoko, who may sign in with more than one account. */
interface RoomMember extends FamilyMember {
  userIds: string[];
}

/** Everything the room knows, for the server only. */
export interface RoomState {
  /** The family's circle in Mukoko, once someone here has a place in it. */
  circleId: string | null;
  /** The people who said what to call them. */
  members: RoomMember[];
  /** What every Mukoko app calls the people in the family. */
  names: { id: string; name: string }[];
  /** The accounts that have a place in the circle, named or not. */
  placed: string[];
  /** People who came before any parent did. */
  waiting: { userId: string; name: string }[];
  /** Messages someone asked the parents to look at. Not what they say. */
  reports: {
    kind: MessageKind;
    messageId: string;
    authorId: string;
    by: string;
    /** A parent has dealt with it. It stays hidden for who reported it. */
    settled: boolean;
  }[];
  /** Who doesn't want to see what someone writes. */
  blocks: { by: string; person: string }[];
  photos: StoredPhoto[];
  /** Who asked us to delete their account. */
  deletions: Deletion[];
}

export interface StoredPhoto extends Photo {
  messageId: string;
  /** Where it is in the bucket. No screen is told. */
  key: string;
}

/**
 * What one family's screens share that isn't a message: who is waiting to hear
 * of a change, which circle is theirs, what the family calls each person, whose
 * writing a parent has turned off, who may send photos, which messages were
 * reported, who blocked whom, where their photos are, which phones to tell of
<<<<<<< HEAD
 * something new, and which shares it follows. Every family has its own, named by its WorkOS organization.
=======
 * something new, and who asked us to delete their account. Every family has its own, named by its WorkOS organization.
>>>>>>> 47fb190 (wip)
 * The messages are in Campfire (lib/family/campfire.ts).
 */
export class FamilyRoom extends DurableObject {
  private readonly phones: PushDevices;
  private readonly deletions: Deletions;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS member (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        can_write INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS account (
        user_id TEXT PRIMARY KEY,
        member_id TEXT NOT NULL
      );
      INSERT OR IGNORE INTO account SELECT user_id, id FROM member;
      CREATE TABLE IF NOT EXISTS shared_name (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS waiting (
        user_id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS circle (
        only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
        id TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS report (
        message_id TEXT NOT NULL,
        by_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        author_id TEXT NOT NULL,
        settled INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (message_id, by_id)
      );
      CREATE TABLE IF NOT EXISTS block (
        by_id TEXT NOT NULL,
        person_id TEXT NOT NULL,
        PRIMARY KEY (by_id, person_id)
      );
      CREATE TABLE IF NOT EXISTS photo_sender (
        member_id TEXT PRIMARY KEY
      );
      CREATE TABLE IF NOT EXISTS photo (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL UNIQUE,
        bucket_key TEXT NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        removed INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS shares (
        only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
        symbols TEXT NOT NULL
      );
    `);
    this.phones = new PushDevices(ctx.storage.sql);
    this.deletions = new Deletions(ctx.storage.sql);
  }

  /** Connects a screen that wants to know when something changes. */
  fetch(request: Request): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const screen: Screen = {
      userId: request.headers.get(USER_HEADER) ?? "",
      wantsNews: new URL(request.url).searchParams.get("with") === TYPING,
      typedAt: 0,
    };
    (server as RoomSocket).serializeAttachment(screen);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Someone is writing. The others are told who, and nothing is kept. */
  webSocketMessage(socket: RoomSocket, message: string | ArrayBuffer) {
    if (message !== TYPING) return;
    const screen = socket.deserializeAttachment() as Screen;
    const now = Date.now();
    // Half the time, because a phone's messages don't arrive evenly.
    if (now - screen.typedAt < TYPING_EVERY_MS / 2) return;
    socket.serializeAttachment({ ...screen, typedAt: now });
    const [writer] = this.ctx.storage.sql
      .exec<{ id: string }>(
        `SELECT member.id FROM member JOIN account ON member_id = member.id
         WHERE account.user_id = ? AND can_write = 1`,
        screen.userId,
      )
      .toArray();
    if (writer) this.tell({ typing: writer.id }, screen.userId);
  }

  look(): RoomState {
    const accounts = this.ctx.storage.sql
      .exec<{
        user_id: string;
        member_id: string;
      }>("SELECT user_id, member_id FROM account")
      .toArray();
    return {
      circleId: this.circleId(),
      members: this.members().map((member) => ({
        ...member,
        userIds: accounts
          .filter(({ member_id }) => member_id === member.id)
          .map(({ user_id }) => user_id),
      })),
      names: this.ctx.storage.sql
        .exec<{ id: string; name: string }>("SELECT id, name FROM shared_name")
        .toArray()
        .map(({ id, name }) => ({ id, name })),
      placed: accounts.map(({ user_id }) => user_id),
      waiting: this.ctx.storage.sql
        .exec<{
          user_id: string;
          name: string;
        }>("SELECT user_id, name FROM waiting ORDER BY name")
        .toArray()
        .map(({ user_id, name }) => ({ userId: user_id, name })),
      reports: this.ctx.storage.sql
        .exec<{
          message_id: string;
          by_id: string;
          kind: MessageKind;
          author_id: string;
          settled: number;
        }>("SELECT * FROM report ORDER BY rowid")
        .toArray()
        .map((row) => ({
          kind: row.kind,
          messageId: row.message_id,
          authorId: row.author_id,
          by: row.by_id,
          settled: row.settled === 1,
        })),
      blocks: this.ctx.storage.sql
        .exec<{
          by_id: string;
          person_id: string;
        }>("SELECT by_id, person_id FROM block ORDER BY rowid")
        .toArray()
        .map(({ by_id, person_id }) => ({ by: by_id, person: person_id })),
      photos: this.ctx.storage.sql
        .exec<{
          id: string;
          message_id: string;
          bucket_key: string;
          width: number;
          height: number;
        }>("SELECT * FROM photo WHERE removed = 0")
        .toArray()
        .map(({ id, message_id, bucket_key, width, height }) => ({
          id,
          messageId: message_id,
          key: bucket_key,
          width,
          height,
        })),
      deletions: this.deletions.list(),
    };
  }

  addPhoto({ id, messageId, key, width, height }: StoredPhoto) {
    this.ctx.storage.sql.exec(
      `INSERT INTO photo (id, message_id, bucket_key, width, height)
       VALUES (?, ?, ?, ?, ?)`,
      id,
      messageId,
      key,
      width,
      height,
    );
  }

  /**
   * Nobody can open the message's photo from now on. The alarm deletes the
   * file, because an alarm that fails is tried again.
   */
  async removePhoto(messageId: string) {
    const removed = this.ctx.storage.sql
      .exec(
        "UPDATE photo SET removed = 1 WHERE message_id = ? RETURNING id",
        messageId,
      )
      .toArray();
    if (removed.length > 0) await this.ctx.storage.setAlarm(Date.now());
  }

  async alarm() {
    await this.deletions.sendEmails(
      (userId) => this.nameOf(userId),
      this.ctx.id.name ?? "",
    );
    await this.sendEmailsLater();
    const { sql } = this.ctx.storage;
    const removed = sql
      .exec<{
        id: string;
        bucket_key: string;
      }>("SELECT id, bucket_key FROM photo WHERE removed = 1")
      .toArray();
    for (const { id, bucket_key } of removed) {
      await env.PHOTOS.delete(bucket_key);
      sql.exec("DELETE FROM photo WHERE id = ?", id);
    }
    if (await this.phones.readReceipts()) await this.readReceiptsLater();
  }

  private readReceiptsLater() {
    return this.wakeBy(Date.now() + RECEIPTS_AFTER_MS);
  }

  /** There is one alarm for everything, so an earlier one stays. */
  private async wakeBy(time: number) {
    const set = await this.ctx.storage.getAlarm();
    if (set === null || set > time) await this.ctx.storage.setAlarm(time);
  }

  private async sendEmailsLater() {
    const next = this.deletions.nextEmailAt();
    if (next !== null) await this.wakeBy(next);
  }

  /** The alarm tells us, because an email that fails is tried again there. */
  async askForDeletion(userId: string) {
    this.deletions.ask(userId);
    await this.sendEmailsLater();
    this.announce();
  }

  async cancelDeletion(userId: string) {
    this.deletions.cancel(userId);
    await this.sendEmailsLater();
    this.announce();
  }

  private nameOf(userId: string) {
    const { members, names, waiting } = this.look();
    const id = this.personOf(userId);
    return (
      [...names, ...members].find((one) => one.id === id)?.name ??
      waiting.find((one) => one.userId === userId)?.name ??
      "Someone without a name"
    );
  }

  savePhone(personId: string, device: PushDevice) {
    this.phones.save(personId, device);
  }

  removePhone(token: string) {
    this.phones.remove(token);
  }

  /**
   * Tells the family's phones, also those where the app is closed. Whoever did
   * it doesn't wait for that, and a fault never undoes what they did.
   */
  notify(event: FamilyEvent, userId: string) {
    const id = this.personOf(userId);
    if (!id) return;
    const { members, names } = this.look();
    const { name } = [...members, ...names].find((one) => one.id === id) ?? {
      name: "Someone",
    };
    const told = this.phones
      .tell(event, { id, name })
      .then((sent) => (sent ? this.readReceiptsLater() : undefined))
      .catch((error: unknown) => {
        logger.error("Could not tell a family's phones", error);
      });
    this.ctx.waitUntil(told);
  }

  report(kind: MessageKind, messageId: string, authorId: string, by: string) {
    this.ctx.storage.sql.exec(
      `INSERT OR IGNORE INTO report (message_id, by_id, kind, author_id)
       VALUES (?, ?, ?, ?)`,
      messageId,
      by,
      kind,
      authorId,
    );
  }

  /** A parent has dealt with this message. */
  settleReport(messageId: string) {
    this.ctx.storage.sql.exec(
      "UPDATE report SET settled = 1 WHERE message_id = ?",
      messageId,
    );
  }

  setBlocked(by: string, person: string, isBlocked: boolean) {
    this.ctx.storage.sql.exec(
      isBlocked
        ? "INSERT OR IGNORE INTO block (by_id, person_id) VALUES (?, ?)"
        : "DELETE FROM block WHERE by_id = ? AND person_id = ?",
      by,
      person,
    );
  }

  private circleId(): string | null {
    const [circle] = this.ctx.storage.sql
      .exec<{ id: string }>("SELECT id FROM circle")
      .toArray();
    return circle?.id ?? null;
  }

  /** The servers API says which circle is the family's. */
  setCircle(id: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO circle (only_row, id) VALUES (1, ?)
       ON CONFLICT (only_row) DO UPDATE SET id = excluded.id`,
      id,
    );
  }

  /** Someone gave their name before any parent opened the family. */
  wait(userId: string, name: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO waiting (user_id, name) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET name = excluded.name`,
      userId,
      name,
    );
  }

  /** A name from Mukoko is used before one that was only typed here. */
  private members(): FamilyMember[] {
    return this.ctx.storage.sql
      .exec<{
        id: string;
        name: string;
        can_write: number;
        sends_photos: number;
      }>(
        `SELECT member.id, coalesce(shared_name.name, member.name) AS name,
           can_write,
           member.id IN (SELECT member_id FROM photo_sender) AS sends_photos
         FROM member LEFT JOIN shared_name ON shared_name.id = member.id
         ORDER BY 2`,
      )
      .toArray()
      .map(({ id, name, can_write, sends_photos }) => ({
        id,
        name,
        canWrite: can_write === 1,
        canSendPhotos: sends_photos === 1,
      }));
  }

  /** This account is this person, who has a place in the circle. */
  setPlace(id: string, userId: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO account (user_id, member_id) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET member_id = excluded.member_id`,
      userId,
      id,
    );
  }

  /** The person this account is in Mukoko, once they have a place. */
  personOf(userId: string): string | null {
    const [account] = this.ctx.storage.sql
      .exec<{ member_id: string }>(
        "SELECT member_id FROM account WHERE user_id = ?",
        userId,
      )
      .toArray();
    return account?.member_id ?? null;
  }

  /** A copy of the name Mukoko has. Without one, the name typed here is used. */
  setSharedName(id: string, name: string | null) {
    if (name === null) {
      this.ctx.storage.sql.exec("DELETE FROM shared_name WHERE id = ?", id);
      return;
    }
    this.ctx.storage.sql.exec(
      `INSERT INTO shared_name (id, name) VALUES (?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
      id,
      name,
    );
  }

  /** Everyone in the family now, so nobody who left keeps a name here. */
  setSharedNames(people: { id: string; name: string | null }[]) {
    this.ctx.storage.sql.exec("DELETE FROM shared_name");
    for (const { id, name } of people) this.setSharedName(id, name);
    this.phones.keepOnly(people.map(({ id }) => id));
  }

  setName(id: string, userId: string, name: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO member (id, user_id, name) VALUES (?, ?, ?)
       ON CONFLICT (id) DO UPDATE
       SET user_id = excluded.user_id, name = excluded.name`,
      id,
      userId,
      name,
    );
    this.ctx.storage.sql.exec("DELETE FROM waiting WHERE user_id = ?", userId);
  }

  /** A parent turns writing off or on for someone. Reading always stays on. */
  setCanWrite(id: string, canWrite: boolean): boolean {
    return (
      this.ctx.storage.sql
        .exec(
          "UPDATE member SET can_write = ? WHERE id = ? RETURNING id",
          canWrite ? 1 : 0,
          id,
        )
        .toArray().length > 0
    );
  }

  /** A parent lets someone send photos, or stops it. It starts off. */
  setCanSendPhotos(id: string, canSendPhotos: boolean): boolean {
    if (!this.members().some((member) => member.id === id)) return false;
    this.ctx.storage.sql.exec(
      canSendPhotos
        ? "INSERT OR IGNORE INTO photo_sender (member_id) VALUES (?)"
        : "DELETE FROM photo_sender WHERE member_id = ?",
      id,
    );
    return true;
  }

  /** The shares a parent chose, which can be none. Null until one does. */
  shares(): string[] | null {
    const [row] = this.ctx.storage.sql
      .exec<{ symbols: string }>("SELECT symbols FROM shares")
      .toArray();
    return row ? JSON.parse(row.symbols) : null;
  }

  setShares(symbols: string[] | null) {
    if (symbols === null) {
      this.ctx.storage.sql.exec("DELETE FROM shares");
      return;
    }
    this.ctx.storage.sql.exec(
      `INSERT INTO shares (only_row, symbols) VALUES (1, ?)
       ON CONFLICT (only_row) DO UPDATE SET symbols = excluded.symbols`,
      JSON.stringify(symbols),
    );
  }

  /**
   * Says that something changed, never what. Each screen then asks for it with
   * its own sign-in, so someone removed from the family reads nothing more.
   */
  announce() {
    this.send(this.ctx.getWebSockets(), "changed");
  }

  /** Passes on news to the screens that want it, but not to who made it. */
  tell(news: LiveNews, fromUserId?: string) {
    const screens = this.ctx.getWebSockets().filter((socket) => {
      const { wantsNews, userId } = socket.deserializeAttachment() as Screen;
      return wantsNews && userId !== fromUserId;
    });
    this.send(screens, JSON.stringify(news));
  }

  private send(screens: RoomSocket[], text: string) {
    for (const socket of screens) {
      try {
        socket.send(text);
      } catch {
        // That screen has gone; it asks for everything when it comes back.
      }
    }
  }
}
