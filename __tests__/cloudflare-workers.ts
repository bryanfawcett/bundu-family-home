import { DatabaseSync } from "node:sqlite";
import { serversApi } from "./servers-api";

/**
 * Stands in for Cloudflare's runtime: every room gets its own real SQLite
 * database, as a Durable Object does.
 */
class Sql {
  private database = new DatabaseSync(":memory:");
  exec(query: string, ...values: (string | number)[]) {
    if (values.length === 0 && query.includes("CREATE")) {
      this.database.exec(query);
      return { toArray: () => [] };
    }
    const rows = this.database.prepare(query).all(...values);
    return { toArray: () => rows };
  }
}

export class DurableObject {
  constructor(protected ctx: unknown) {}
}

const rooms = new Map<string, unknown>();
export const sockets = new Map<string, { send: jest.Mock }[]>();
export const resetRooms = () => {
  rooms.clear();
  sockets.clear();
};

export const env = {
  SIGN_IN_LIMIT: { limit: jest.fn(async () => ({ success: true })) },
  SERVERS_API: { fetch: serversApi },
  WEATHER_API: { fetch: jest.fn() },
  FAMILY_ROOM: {
    getByName(name: string) {
      if (!rooms.has(name)) {
        // Loaded here because the room itself imports this file.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { FamilyRoom } = require("@/worker/family-room");
        const ctx = {
          storage: { sql: new Sql() },
          getWebSockets: () => sockets.get(name) ?? [],
        };
        rooms.set(name, new FamilyRoom(ctx, {}));
      }
      return rooms.get(name) as { announce(): void };
    },
  },
};
