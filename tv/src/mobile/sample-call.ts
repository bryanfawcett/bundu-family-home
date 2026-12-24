import type {
  CallPerson,
  ClientMessage,
  RoomMessage,
} from "../../../lib/calls/protocol";

/**
 * A made-up call room for sample builds. It is on the phone itself, and sends
 * the person's own picture and sound back as a cousin's, through the same
 * connections as a real call.
 */
export function openSampleCall(): WebSocket {
  const listeners: Record<string, ((event: { data?: string }) => void)[]> = {};
  const tell = (type: string, data?: string) =>
    listeners[type]?.forEach((listener) => listener({ data }));
  const answer = (message: RoomMessage) =>
    setTimeout(() => tell("message", JSON.stringify(message)), 50);

  const person = (id: string, name: string, cameraOn: boolean): CallPerson => ({
    id,
    name,
    cameraOn,
    micOn: true,
    live: true,
  });
  const roster = (others: CallPerson[]) =>
    answer({
      type: "roster",
      roster: { people: [person("me", "Me", true), ...others], screens: 1 },
    });

  let incoming: RTCPeerConnection | undefined;
  let outgoing: RTCPeerConnection | undefined;
  const settled = () => new Promise((resolve) => setTimeout(resolve, 1_000));

  async function handle(message: ClientMessage) {
    switch (message.type) {
      case "join":
        answer({ type: "joined", id: "me", iceServers: [] });
        roster([]);
        return;
      case "publish":
        incoming = new RTCPeerConnection();
        await incoming.setRemoteDescription({
          type: "offer",
          sdp: message.sdp,
        });
        await incoming.setLocalDescription();
        await settled();
        answer({
          type: "publish-answer",
          sdp: incoming.localDescription!.sdp,
        });
        return;
      case "published":
        roster([person("cousin", "Zoë", true)]);
        return;
      case "watch": {
        if (message.personIds.length === 0 || !incoming) {
          return answer({ type: "watch-done" });
        }
        const sender = new RTCPeerConnection();
        outgoing = sender;
        const sent = incoming
          .getTransceivers()
          .map(({ receiver }) =>
            sender.addTransceiver(receiver.track, { direction: "sendonly" }),
          );
        await sender.setLocalDescription();
        await settled();
        answer({
          type: "watch-offer",
          sdp: sender.localDescription!.sdp,
          tracks: sent.map(({ mid }) => ({ mid: mid!, personId: "cousin" })),
        });
        return;
      }
      case "answer":
        await outgoing?.setRemoteDescription({
          type: "answer",
          sdp: message.sdp,
        });
        answer({ type: "watch-done" });
    }
  }

  const socket = {
    readyState: WebSocket.OPEN,
    addEventListener(type: string, listener: (event: object) => void) {
      (listeners[type] ??= []).push(listener);
    },
    send(text: string) {
      if (text === "ping")
        return void setTimeout(() => tell("message", "pong"));
      handle(JSON.parse(text)).catch((error) =>
        console.warn("The sample call stopped", error),
      );
    },
    close() {
      incoming?.close();
      outgoing?.close();
    },
  };
  setTimeout(() => tell("open"), 50);
  return socket as unknown as WebSocket;
}
