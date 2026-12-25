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
const sealRooms = new Map<string, unknown>();
export const sockets = new Map<string, { send: jest.Mock }[]>();
/** What a room still does after it has answered. */
export const later: Promise<unknown>[] = [];
/** What is in the photo bucket. */
export const photos = new Map<string, Uint8Array>();
export const resetRooms = () => {
  rooms.clear();
  photos.clear();
  sealRooms.clear();
  sockets.clear();
};

export const env = {
  SIGN_IN_LIMIT: { limit: jest.fn(async () => ({ success: true })) },
  SERVERS_API: { fetch: serversApi },
  WEATHER_API: { fetch: jest.fn() },
  EMAIL: { send: jest.fn<Promise<object>, [unknown]>(async () => ({})) },
  PHOTOS: {
    put: async (key: string, value: Uint8Array) => photos.set(key, value),
    get: async (key: string) => {
      const bytes = photos.get(key);
      if (!bytes) return null;
      return {
        body: new Blob([bytes as never]).stream(),
        httpEtag: `"${key}"`,
      };
    },
    delete: async (key: string) => {
      photos.delete(key);
    },
  },
  SEAL_ROOM: {
    getByName(name: string) {
      if (!sealRooms.has(name)) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { SealRoom } = require("@/worker/seal-room");
        sealRooms.set(name, new SealRoom({ storage: { sql: new Sql() } }, {}));
      }
      return sealRooms.get(name);
    },
  },
  FAMILY_ROOM: {
    getByName(name: string) {
      if (!rooms.has(name)) {
        // Loaded here because the room itself imports this file.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { FamilyRoom } = require("@/worker/family-room");
        let alarm: number | null = null;
        const ctx = {
          id: { name },
          storage: {
            sql: new Sql(),
            setAlarm: async (time: number) => void (alarm = time),
            getAlarm: async () => alarm,
          },
          waitUntil: (work: Promise<unknown>) => void later.push(work),
          getWebSockets: () => sockets.get(name) ?? [],
        };
        rooms.set(name, new FamilyRoom(ctx, {}));
      }
      return rooms.get(name) as { announce(): void };
    },
  },
};
