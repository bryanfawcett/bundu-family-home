import { CallClient, type CallDevice } from "@/lib/calls/client";

class Socket extends EventTarget {
  readyState = 0;
  send = jest.fn();
  close = jest.fn();
}

/** Lets a call run out of tries, and returns what it says then. */
async function giveUp(
  signIn: "signed-in" | "unreachable",
  onSocket: (socket: Socket) => void,
) {
  const device: CallDevice = {
    checkSignIn: async () => signIn,
    openSocket() {
      const socket = new Socket();
      setTimeout(() => onSocket(socket), 100);
      return socket as unknown as WebSocket;
    },
    onInterrupted: jest.fn(),
    onGaveUp: jest.fn(),
  };
  const client = new CallClient({ role: "screen" }, device);
  await jest.advanceTimersByTimeAsync(5_000);
  expect(client.getSnapshot()).toMatchObject({
    status: "reconnecting",
    problem: null,
  });
  await jest.advanceTimersByTimeAsync(60_000);
  expect(client.getSnapshot().status).toBe("unavailable");
  client.leave();
  return { problem: client.getSnapshot().problem, onGaveUp: device.onGaveUp };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("a call that doesn't connect", () => {
  it("doesn't blame the internet for a connection that never opens", async () => {
    const { problem, onGaveUp } = await giveUp("signed-in", (socket) =>
      socket.dispatchEvent(new Event("close")),
    );
    expect(problem).toBe("unreached");
    expect(onGaveUp).toHaveBeenCalledTimes(1);
  });

  it("tells a room that can't start the call from a lost connection", async () => {
    const refused = JSON.stringify({ type: "refused", reason: "unavailable" });
    const service = await giveUp("signed-in", (socket) => {
      socket.dispatchEvent(new Event("open"));
      socket.dispatchEvent(new MessageEvent("message", { data: refused }));
    });
    expect(service.problem).toBe("service");
    const lost = await giveUp("signed-in", (socket) => {
      socket.dispatchEvent(new Event("open"));
      socket.dispatchEvent(new Event("close"));
    });
    expect(lost.problem).toBe("lost");
  });

  it("says when the device is offline, and reports nothing", async () => {
    const { problem, onGaveUp } = await giveUp("unreachable", () => {});
    expect(problem).toBe("offline");
    expect(onGaveUp).not.toHaveBeenCalled();
  });
});
