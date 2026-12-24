import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import type {
  FamilyMessage,
  FamilyRoomView,
  FamilyMember,
  Member,
  MessageKind,
} from "@/lib/family/messages";

type PostResult = "sent" | "unnamed" | "turned_off";

interface MessageRow {
  id: number;
  kind: MessageKind;
  text: string;
  date_created: string;
  author_id: string;
  author_name: string;
}

const SELECT = `
  SELECT message.id, kind, text, date_created, author_id,
         member.name AS author_name
  FROM message JOIN member ON member.id = author_id`;

/** The board keeps older notices; it only shows this many. */
const MAX_NOTICES = 100;

const toMessage = (row: MessageRow): FamilyMessage => ({
  id: row.id,
  kind: row.kind,
  text: row.text,
  dateCreated: row.date_created,
  author: { id: row.author_id, name: row.author_name },
});

/**
 * One family's chat and message board. Every family has its own, named by its
 * WorkOS organization, with its own database: there is no query that could
 * return another family's messages.
 */
export class FamilyRoom extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS member (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        can_write INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS message (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL,
        text TEXT NOT NULL,
        date_created TEXT NOT NULL,
        author_id TEXT NOT NULL REFERENCES member (id)
      );
      CREATE INDEX IF NOT EXISTS message_by_kind ON message (kind, id);
    `);
  }

  /** Connects a screen that wants to know when something changes. */
  fetch(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  view(member: Member, chatLimit: number): FamilyRoomView {
    const chat = this.rows<MessageRow>(
      `${SELECT} WHERE kind = 'chat' ORDER BY message.id DESC LIMIT ?`,
      chatLimit + 1,
    );
    const notices = this.rows<MessageRow>(
      `${SELECT} WHERE kind = 'notice' ORDER BY message.id DESC LIMIT ?`,
      MAX_NOTICES,
    );
    const me = this.find(member.id);
    return {
      me: {
        ...member,
        name: me?.name ?? null,
        canWrite: me?.canWrite ?? true,
      },
      chat: chat.slice(0, chatLimit).reverse().map(toMessage),
      hasEarlierChat: chat.length > chatLimit,
      notices: notices.map(toMessage),
      members: member.isGuardian ? this.members() : [],
    };
  }

  setName(memberId: string, name: string) {
    this.ctx.storage.sql.exec(
      `INSERT INTO member (id, name) VALUES (?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
      memberId,
      name,
    );
    this.announce();
  }

  /** A parent turns writing off or on for someone. Reading always stays on. */
  setCanWrite(memberId: string, canWrite: boolean): boolean {
    const changed = this.rows(
      "UPDATE member SET can_write = ? WHERE id = ? RETURNING id",
      canWrite ? 1 : 0,
      memberId,
    );
    if (changed.length === 0) return false;
    this.announce();
    return true;
  }

  post(memberId: string, kind: MessageKind, text: string): PostResult {
    const author = this.find(memberId);
    // They haven't said what the family calls them yet.
    if (!author) return "unnamed";
    if (!author.canWrite) return "turned_off";
    this.ctx.storage.sql.exec(
      `INSERT INTO message (kind, text, date_created, author_id)
       VALUES (?, ?, ?, ?)`,
      kind,
      text,
      new Date().toISOString(),
      memberId,
    );
    this.announce();
    return "sent";
  }

  /** People remove their own messages; a guardian removes anyone's. */
  remove(member: Member, messageId: number): boolean {
    const removed = this.rows(
      "DELETE FROM message WHERE id = ? AND (author_id = ? OR ?) RETURNING id",
      messageId,
      member.id,
      member.isGuardian ? 1 : 0,
    );
    if (removed.length === 0) return false;
    this.announce();
    return true;
  }

  private rows<Row>(query: string, ...values: (string | number)[]): Row[] {
    return this.ctx.storage.sql.exec<Row>(query, ...values).toArray();
  }

  private members(): FamilyMember[] {
    return this.rows<{ id: string; name: string; can_write: number }>(
      "SELECT id, name, can_write FROM member ORDER BY name",
    ).map(({ id, name, can_write }) => ({ id, name, canWrite: !!can_write }));
  }

  private find(memberId: string): FamilyMember | undefined {
    return this.members().find(({ id }) => id === memberId);
  }

  /**
   * Says that something changed, never what. Each screen then asks for it with
   * its own sign-in, so someone removed from the family reads nothing more.
   */
  private announce() {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send("changed");
      } catch {
        // That screen has gone; it asks for everything when it comes back.
      }
    }
  }
}
