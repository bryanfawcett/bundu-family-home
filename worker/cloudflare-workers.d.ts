/**
 * The parts of the Workers runtime this app uses. The full generated types
 * replace the browser's own, which the rest of the app needs.
 */
declare const WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };

interface ResponseInit {
  /** The browser's end of a WebSocket, sent with a 101 response. */
  webSocket?: WebSocket;
}

declare module "cloudflare:workers" {
  import type { FamilyRoom } from "@/worker/family-room";

  export interface SqlStorage {
    exec<Row>(
      query: string,
      ...values: (string | number)[]
    ): { toArray(): Row[] };
  }

  export interface DurableObjectState {
    storage: { sql: SqlStorage };
    acceptWebSocket(socket: WebSocket): void;
    getWebSockets(): WebSocket[];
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
    SERVERS_API: { fetch(request: Request): Promise<Response> };
  };
}
