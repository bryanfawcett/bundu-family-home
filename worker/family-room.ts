import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type { FamilyMember } from "@/lib/family/messages";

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
}

/**
 * What one family's screens share that isn't a message: who is waiting to hear
 * of a change, which circle is theirs, what the family calls each person, and
 * whose writing a parent has turned off. Every family has its own, named by its
 * WorkOS organization.
 * The messages are in Campfire (lib/family/campfire.ts).
 */
export class FamilyRoom extends DurableObject {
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
    `);
  }

  /** Connects a screen that wants to know when something changes. */
  fetch(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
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
    };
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
      }>(`SELECT member.id, coalesce(shared_name.name, member.name) AS name,
           can_write
         FROM member LEFT JOIN shared_name ON shared_name.id = member.id
         ORDER BY 2`)
      .toArray()
      .map(({ id, name, can_write }) => ({
        id,
        name,
        canWrite: can_write === 1,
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

  /**
   * Says that something changed, never what. Each screen then asks for it with
   * its own sign-in, so someone removed from the family reads nothing more.
   */
  announce() {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send("changed");
      } catch {
        // That screen has gone; it asks for everything when it comes back.
      }
    }
  }
}
