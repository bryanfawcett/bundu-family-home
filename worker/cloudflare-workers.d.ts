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
  /** The room's end of a connection. What is attached outlives a sleep. */
  export interface RoomSocket extends WebSocket {
    serializeAttachment(value: unknown): void;
    deserializeAttachment(): unknown;
  }

  export interface DurableObjectState {
    /** Holds back every other request until the callback is done. */
    blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
    storage: {
      get<T>(key: string): Promise<T | undefined>;
      list<T>(options: { prefix: string }): Promise<Map<string, T>>;
      put(key: string, value: unknown): Promise<void>;
      /** At most 128 keys. */
      delete(keys: string[]): Promise<number>;
      getAlarm(): Promise<number | null>;
      setAlarm(time: number): Promise<void>;
    };
    acceptWebSocket(socket: WebSocket): void;
    getWebSockets(): RoomSocket[];
    setWebSocketAutoResponse(pair: object): void;
    getWebSocketAutoResponseTimestamp(socket: WebSocket): Date | null;
  }

  export abstract class DurableObject {
    constructor(ctx: DurableObjectState, env: unknown);
    protected ctx: DurableObjectState;
  }

  export const env: {
    CALL_ROOM: {
      getByName(name: string): {
        fetch(request: Request): Promise<Response>;
      };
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
