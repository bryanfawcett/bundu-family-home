/**
 * The parts of the Workers runtime this app uses. The full generated types
 * replace the browser's own, which the rest of the app needs.
 */
declare const WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };

declare const WebSocketRequestResponsePair: new (
  request: string,
  response: string,
) => object;

interface ResponseInit {
  /** The browser's end of a WebSocket, sent with a 101 response. */
  webSocket?: WebSocket;
}

declare module "cloudflare:workers" {
  import type { FamilyRoom } from "@/worker/family-room";
  import type { SealRoom } from "@/worker/seal-room";

  export interface SqlStorage {
    exec<Row>(
      query: string,
      ...values: (string | number)[]
    ): { toArray(): Row[] };
  }

  /** The room's end of a connection. What is attached outlives a sleep. */
  export interface RoomSocket extends WebSocket {
    serializeAttachment(value: unknown): void;
    deserializeAttachment(): unknown;
  }

  export interface DurableObjectState {
    /** The name the room was opened by. */
    id: { name?: string };
    /** Holds back every other request until the callback is done. */
    blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
    storage: {
      sql: SqlStorage;
      get<T>(key: string): Promise<T | undefined>;
      list<T>(options: { prefix: string }): Promise<Map<string, T>>;
      put(key: string, value: unknown): Promise<void>;
      /** At most 128 keys. */
      delete(keys: string[]): Promise<number>;
      getAlarm(): Promise<number | null>;
      setAlarm(time: number): Promise<void>;
    };
    /** Work that goes on after the answer. */
    waitUntil(work: Promise<unknown>): void;
    acceptWebSocket(socket: WebSocket): void;
    getWebSockets(): RoomSocket[];
    setWebSocketAutoResponse(pair: object): void;
    getWebSocketAutoResponseTimestamp(socket: WebSocket): Date | null;
  }

  export abstract class DurableObject {
    constructor(ctx: DurableObjectState, env: unknown);
    protected ctx: DurableObjectState;
  }

  type Stub<T> = { fetch(request: Request): Promise<Response> } & {
    [K in Exclude<keyof T, "fetch">]: T[K] extends (...args: infer A) => infer R
      ? (...args: A) => Promise<Awaited<R>>
      : never;
  };

  export const env: {
    FAMILY_ROOM: { getByName(name: string): Stub<FamilyRoom> };
    SEAL_ROOM: { getByName(name: string): Stub<SealRoom> };
    SIGN_IN_LIMIT: {
      limit(options: { key: string }): Promise<{ success: boolean }>;
    };
    SERVERS_API: { fetch(request: Request): Promise<Response> };
    WEATHER_API: { fetch(request: Request): Promise<Response> };
    CALL_ROOM: {
      getByName(name: string): {
        fetch(request: Request): Promise<Response>;
        names(): Promise<string[]>;
      };
    };
    /** The family's photos. Nothing in it has a public address. */
    PHOTOS: {
      put(
        key: string,
        value: Uint8Array,
        options: { httpMetadata: { contentType: string } },
      ): Promise<unknown>;
      get(
        key: string,
      ): Promise<{ body: ReadableStream; httpEtag: string } | null>;
      delete(key: string): Promise<void>;
    };
    EMAIL: {
      send(email: {
        from: { email: string; name: string };
        to: string;
        subject: string;
        text: string;
      }): Promise<unknown>;
    };
    THEME_BOX: {
      getByName(
        name: string,
      ): Pick<
        import("./theme-box").ThemeBox,
        "list" | "save" | "remove" | "picture"
      >;
    };
  };
}
