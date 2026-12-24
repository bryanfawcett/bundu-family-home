import { requireNativeModule, type SharedObject } from "expo";

/** See modules/live-socket. Only Apple devices have it, and only they need it. */
type Events = {
  open: () => void;
  message: (event: { data: string }) => void;
  close: (event: { reason: string; status: string }) => void;
};
type NativeSocket = InstanceType<typeof SharedObject<Events>> & {
  open(): void;
  send(text: string): void;
  close(): void;
};

/** As much of a browser's WebSocket as a call uses. */
export function openLiveSocket(url: string, origin: string): WebSocket {
  const { LiveSocket } = requireNativeModule<{
    LiveSocket: new (url: string, origin: string) => NativeSocket;
  }>("LiveSocket");
  const native = new LiveSocket(url, origin);
  const socket = {
    readyState: WebSocket.CONNECTING as number,
    addEventListener: <Name extends keyof Events>(
      name: Name,
      listener: Events[Name],
    ) => void native.addListener(name, listener),
    // Neither may reach the native side once it has been let go.
    send(text: string) {
      if (socket.readyState === WebSocket.OPEN) native.send(text);
    },
    close() {
      if (socket.readyState >= WebSocket.CLOSING) return;
      socket.readyState = WebSocket.CLOSING;
      native.close();
    },
  };
  // First, so the listeners of a call find the state as it is.
  native.addListener("open", () => {
    if (socket.readyState === WebSocket.CONNECTING) {
      socket.readyState = WebSocket.OPEN;
    }
  });
  native.addListener("close", ({ reason, status }) => {
    if (socket.readyState !== WebSocket.CLOSING) {
      console.warn("The live connection closed", reason, status);
    }
    socket.readyState = WebSocket.CLOSED;
    // After the call's own listeners have heard it too.
    setTimeout(() => native.release());
  });
  native.open();
  return socket as unknown as WebSocket;
}
