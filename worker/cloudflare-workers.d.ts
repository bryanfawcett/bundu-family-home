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
    storage: {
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
  };
}
