import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type { FamilyMember, WaitingPerson } from "@/lib/family/messages";

interface RoomMember extends FamilyMember {
  /** The account they sign in with. `id` is the person in Mukoko. */
  userId: string;
}

/** Everything the room knows, for the server only. */
export interface RoomState {
  /** The family's circle in Mukoko, once a parent has started it. */
  circleId: string | null;
  members: RoomMember[];
  waiting: WaitingPerson[];
  /** Parents in WorkOS who weren't yet looking after the circle. */
  parents: { userId: string; step: ParentStep }[];
}

/** How far a parent has come: seen, invited to the circle, or made a keeper. */
export type ParentStep = "seen" | "invited" | "keeper";

/**
 * What one family's screens share that isn't a message: who is waiting to hear
 * of a change, which circle is theirs, what the family calls each person, who
 * is waiting to be let in, and whose writing a parent has turned off. Every family has its own, named by its WorkOS organization.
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
      CREATE TABLE IF NOT EXISTS waiting (
        user_id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS parent (
        user_id TEXT PRIMARY KEY,
        step TEXT NOT NULL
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
    return {
      circleId: this.circleId(),
      members: this.members(),
      waiting: this.ctx.storage.sql
        .exec<{
          user_id: string;
          name: string;
        }>("SELECT user_id, name FROM waiting ORDER BY name")
        .toArray()
        .map(({ user_id, name }) => ({ id: user_id, name })),
      parents: this.ctx.storage.sql
        .exec<{
          user_id: string;
          step: ParentStep;
        }>("SELECT user_id, step FROM parent")
        .toArray()
        .map(({ user_id, step }) => ({ userId: user_id, step })),
    };
  }

  private circleId(): string | null {
    const [circle] = this.ctx.storage.sql
      .exec<{ id: string }>("SELECT id FROM circle")
      .toArray();
    return circle?.id ?? null;
  }

  /** Two parents may start one at once. The first is kept, and returned. */
  setCircle(id: string): string {
    this.ctx.storage.sql.exec(
      "INSERT INTO circle (only_row, id) VALUES (1, ?) ON CONFLICT DO NOTHING",
      id,
    );
    return this.circleId() ?? id;
  }

  /** Someone gave their name, and a parent has yet to let them in. */
  wait(userId: string, name: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO waiting (user_id, name) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET name = excluded.name`,
      userId,
      name,
    );
  }

  setParent(userId: string, step: ParentStep) {
    this.ctx.storage.sql.exec(
      `INSERT INTO parent (user_id, step) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET step = excluded.step`,
      userId,
      step,
    );
  }

  private members(): RoomMember[] {
    return this.ctx.storage.sql
      .exec<{
        id: string;
        user_id: string;
        name: string;
        can_write: number;
      }>("SELECT id, user_id, name, can_write FROM member ORDER BY name")
      .toArray()
      .map(({ id, user_id, name, can_write }) => ({
        id,
        userId: user_id,
        name,
        canWrite: can_write === 1,
      }));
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
