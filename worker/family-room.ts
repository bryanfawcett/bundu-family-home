import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type { FamilyMember } from "@/lib/family/messages";

interface RoomMember extends FamilyMember {
  /** The account they sign in with. `id` is the person in Mukoko. */
  userId: string;
}

/**
 * What one family's screens share that isn't a message: who is waiting to hear
 * of a change, what the family calls each person, and whose writing a parent
 * has turned off. Every family has its own, named by its WorkOS organization.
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
      )
    `);
  }

  /** Connects a screen that wants to know when something changes. */
  fetch(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  members(): RoomMember[] {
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
