import {
  pictureSize,
  type CallRoster,
  type ClientMessage,
  type PictureSize,
  type RoomMessage,
} from "./protocol";
import type { CallProblem } from "./problems";

export type CallStatus =
  "connecting" | "on-call" | "reconnecting" | "full" | "ended" | "unavailable";

export interface CallSnapshot {
  status: CallStatus;
  /** Why the call isn't available, once it has stopped trying. */
  problem: CallProblem | null;
  /** This device in the roster, so a phone can leave itself out. */
  id: string | null;
  roster: CallRoster;
  /** Pictures and sound of other people, by person. */
  streams: ReadonlyMap<string, MediaStream>;
}

export type Joining =
  { role: "screen" } | { role: "person"; name: string; media: MediaStream };

/** What a browser and the phone app do differently. */
export interface CallDevice {
  /**
   * Loads something, which renews an expired sign-in: a live connection can't
   * do that for itself. When signed out, the device also shows the sign-in.
   */
  checkSignIn: () => Promise<"signed-in" | "signed-out" | "unreachable">;
  openSocket: () => WebSocket;
  onInterrupted: (error: unknown) => void;
  /** The call stopped trying. Being offline is nobody's fault, so not then. */
  onGaveUp: (message: string) => void;
}

const PING_MS = 10_000;
const RETRY_MS = 2_000;
/** How often a call may fail to start in a row before it says so. */
const MAX_FAILURES = 4;

export const EMPTY_CALL: CallSnapshot = {
  status: "connecting",
  problem: null,
  id: null,
  roster: { people: [], screens: 0 },
  streams: new Map(),
};

/** Waits for network routes, but not for a route that never answers. */
function routesFound(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 1_000);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState !== "complete") return;
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Many TVs can play only one or two videos in hardware at a time. Every
 * browser can play VP8 in software, so a whole grid of it works anywhere.
 */
function preferVp8(transceiver: RTCRtpTransceiver) {
  const codecs = RTCRtpSender.getCapabilities("video")?.codecs ?? [];
  const vp8 = codecs.filter(({ mimeType }) => /\/(vp8|rtx)$/i.test(mimeType));
  if (vp8.some(({ mimeType }) => /vp8/i.test(mimeType))) {
    transceiver.setCodecPreferences(vp8);
  }
}

/** One device's place in the family call. It reconnects until it leaves. */
export class CallClient {
  private snapshot = EMPTY_CALL;
  private readonly listeners = new Set<() => void>();
  private socket: WebSocket | null = null;
  private sending: RTCPeerConnection | null = null;
  private receiving: RTCPeerConnection | null = null;
  private iceServers: RTCIceServer[] = [];
  private size: PictureSize | null = null;
  private watchBusy = false;
  private watchAgain = false;
  private pingTimer?: ReturnType<typeof setInterval>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private watchTimer?: ReturnType<typeof setTimeout>;
  private lastPong = 0;
  private failures = 0;
  private left = false;
  private micOn = true;
  private cameraOn: boolean;
  /** Sends the camera, or nothing while it is off. */
  private camera: RTCRtpSender | null = null;

  constructor(
    private readonly joining: Joining,
    private readonly device: CallDevice,
  ) {
    this.cameraOn =
      joining.role === "person" && joining.media.getVideoTracks().length > 0;
    void this.start();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  setDevices(micOn: boolean, cameraOn: boolean) {
    this.micOn = micOn;
    this.cameraOn = cameraOn;
    if (this.joining.role === "person") {
      for (const track of this.joining.media.getTracks()) {
        track.enabled = track.kind === "audio" ? micOn : cameraOn;
      }
    }
    this.send({ type: "state", micOn, cameraOn });
  }

  /**
   * Sends this camera, or none, and turns the one before it off. A voice call
   * starts without one, so nobody is asked for a camera they don't use.
   */
  setCamera(track: MediaStreamTrack | null) {
    if (this.joining.role !== "person") return;
    const { media } = this.joining;
    // Joining again sends the camera that is in the media by then. A closed
    // connection never answers, so nothing waits for one.
    this.camera?.replaceTrack(track).catch((error: unknown) => {
      if (this.left) return;
      this.device.onInterrupted(error);
      this.retry("media");
    });
    for (const before of media.getVideoTracks()) {
      media.removeTrack(before);
      before.stop();
    }
    if (track) media.addTrack(track);
    this.setDevices(this.micOn, track !== null);
  }

  leave() {
    this.left = true;
    this.disconnect();
  }

  private set(change: Partial<CallSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.listeners) listener();
  }

  private send(message: ClientMessage) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  private async start() {
    const attempt = this.failures;
    const signIn = await this.device.checkSignIn().catch(() => "unreachable");
    if (this.left || attempt !== this.failures) return;
    if (signIn === "signed-in") this.connect();
    else if (signIn === "unreachable") this.retry("offline");
  }

  private connect() {
    const socket = this.device.openSocket();
    this.socket = socket;
    this.lastPong = Date.now();
    let opened = false;

    socket.addEventListener("open", () => {
      opened = true;
      const { joining } = this;
      this.send(
        joining.role === "person"
          ? {
              type: "join",
              role: "person",
              name: joining.name,
              cameraOn: this.cameraOn,
            }
          : { type: "join", role: "screen" },
      );
    });
    socket.addEventListener("message", ({ data }) => {
      if (this.socket !== socket) return;
      if (data === "pong") {
        this.lastPong = Date.now();
        return;
      }
      this.handle(JSON.parse(data)).catch((error: unknown) => {
        if (this.socket !== socket) return;
        this.device.onInterrupted(error);
        this.retry("media");
      });
    });
    socket.addEventListener("close", () => {
      if (this.socket === socket) this.retry(opened ? "lost" : "unreached");
    });
    this.pingTimer = setInterval(() => {
      if (Date.now() - this.lastPong > PING_MS * 3) {
        this.retry(opened ? "lost" : "unreached");
      } else if (socket.readyState === WebSocket.OPEN) socket.send("ping");
    }, PING_MS);
  }

  private disconnect() {
    clearInterval(this.pingTimer);
    clearTimeout(this.retryTimer);
    clearTimeout(this.watchTimer);
    const { socket } = this;
    this.socket = null;
    socket?.close();
    this.sending?.close();
    this.receiving?.close();
    this.sending = null;
    this.receiving = null;
    this.camera = null;
    this.size = null;
    this.watchBusy = false;
    this.watchAgain = false;
  }

  private retry(problem: CallProblem) {
    this.disconnect();
    if (this.left) return;
    this.failures += 1;
    const gaveUp = this.failures >= MAX_FAILURES;
    this.set({
      ...EMPTY_CALL,
      status: gaveUp ? "unavailable" : "reconnecting",
      problem: gaveUp ? problem : null,
    });
    if (gaveUp) {
      if (problem !== "offline") {
        this.device.onGaveUp(`A call didn't connect: ${problem}`);
      }
      return;
    }
    this.retryTimer = setTimeout(
      () => void this.start(),
      RETRY_MS * this.failures,
    );
  }

  private async handle(message: RoomMessage) {
    switch (message.type) {
      case "joined":
        this.iceServers = message.iceServers;
        this.set({ status: "on-call", id: message.id });
        if (this.joining.role === "person") await this.publish();
        // A TV alone in the room has nothing to prove its connection with.
        else this.failures = 0;
        return;
      case "roster":
        this.set({ roster: message.roster });
        this.syncWatching();
        return;
      case "publish-answer":
        await this.sending?.setRemoteDescription({
          type: "answer",
          sdp: message.sdp,
        });
        return;
      case "watch-offer":
        return this.receive(message);
      case "watch-done":
        this.watchBusy = false;
        if (this.watchAgain) this.syncWatching();
        // Someone's camera can take a moment to arrive, so ask again.
        else if (this.missing().length > 0) {
          this.watchTimer = setTimeout(() => this.syncWatching(), RETRY_MS);
        }
        return;
      case "refused":
        if (message.reason === "unavailable") return this.retry("service");
        this.disconnect();
        this.set({ ...EMPTY_CALL, status: message.reason });
    }
  }

  private newConnection(bundlePolicy?: RTCBundlePolicy) {
    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      bundlePolicy,
    });
    pc.addEventListener("connectionstatechange", () => {
      if (pc !== this.sending && pc !== this.receiving) return;
      if (pc.connectionState === "failed") this.retry("media");
      if (pc.connectionState !== "connected") return;
      this.failures = 0;
      if (pc === this.sending) this.send({ type: "published" });
    });
    return pc;
  }

  private async publish() {
    if (this.joining.role !== "person") return;
    const { media } = this.joining;
    const pc = this.newConnection("max-bundle");
    this.sending = pc;
    const [audioTrack] = media.getAudioTracks();
    const [videoTrack] = media.getVideoTracks();
    const audio = pc.addTransceiver(audioTrack ?? "audio", {
      direction: "sendonly",
    });
    const video = pc.addTransceiver(videoTrack ?? "video", {
      direction: "sendonly",
      sendEncodings: [
        { rid: "a", maxBitrate: 600_000, maxFramerate: 24 },
        {
          rid: "b",
          scaleResolutionDownBy: 2,
          maxBitrate: 160_000,
          maxFramerate: 15,
        },
      ],
    });
    preferVp8(video);
    this.camera = video.sender;
    // TEMPORARY-CHECK
    const watch = setInterval(async () => {
      if (pc !== this.sending) return clearInterval(watch);
      const all = [...(await pc.getStats()).values()] as Record<string, unknown>[];
      for (const s of all) {
        if (s.type === "outbound-rtp" && s.kind === "video")
          console.log("CHECK out", s.rid, s.active, s.framesEncoded, s.framesSent, s.qualityLimitationReason, s.encoderImplementation, s.targetBitrate, s.pliCount);
        if (s.type === "media-source" && s.kind === "video")
          console.log("CHECK source", s.frames, s.width, s.height, s.trackIdentifier);
      }
      console.log("CHECK track", video.sender.track?.id, video.direction, video.currentDirection);
    }, 2000);
    await pc.setLocalDescription();
    await routesFound(pc);
    if (pc !== this.sending) return;
    this.send({
      type: "publish",
      sdp: pc.localDescription!.sdp,
      audioMid: audio.mid!,
      videoMid: video.mid!,
    });
    this.send({ type: "state", micOn: this.micOn, cameraOn: this.cameraOn });
  }

  /** Everyone else whose camera has reached the call. */
  private wanted() {
    const { roster, id } = this.snapshot;
    return roster.people
      .filter((person) => person.live && person.id !== id)
      .map((person) => person.id);
  }

  /** People whose picture, or sound on a phone, isn't here yet. */
  private missing() {
    const { roster, streams } = this.snapshot;
    const cameras = new Map(roster.people.map((one) => [one.id, one.cameraOn]));
    return this.wanted().filter((id) => {
      const stream = streams.get(id);
      const noPicture = cameras.get(id) && !stream?.getVideoTracks().length;
      const noSound =
        this.joining.role === "person" && !stream?.getAudioTracks().length;
      return noPicture || noSound;
    });
  }

  /** Asks for whoever joined, and lets go of whoever left. */
  private syncWatching() {
    clearTimeout(this.watchTimer);
    if (this.watchBusy) {
      this.watchAgain = true;
      return;
    }
    this.watchAgain = false;
    const { streams } = this.snapshot;
    const wanted = this.wanted();
    const missing = this.missing();
    const kept = new Map([...streams].filter(([id]) => wanted.includes(id)));
    const someoneLeft = kept.size < streams.size;
    if (someoneLeft) this.set({ streams: kept });

    const size = pictureSize(wanted.length, this.joining.role);
    if (someoneLeft || missing.length > 0) {
      this.watchBusy = true;
      // New pictures come in this size; the ones already here change after.
      if (kept.size === 0) this.size = size;
      this.watchAgain = this.size !== size;
      this.send({ type: "watch", personIds: wanted, size });
    } else if (this.size !== size) {
      this.size = size;
      this.send({ type: "size", size });
    }
  }

  private async receive({
    sdp,
    tracks,
  }: Extract<RoomMessage, { type: "watch-offer" }>) {
    this.receiving ??= this.newConnection();
    const pc = this.receiving;
    await pc.setRemoteDescription({ type: "offer", sdp });
    if (pc !== this.receiving) return;
    const streams = new Map(this.snapshot.streams);
    for (const { mid, personId } of tracks) {
      const track = pc.getTransceivers().find((one) => one.mid === mid)
        ?.receiver.track;
      if (!track) continue;
      const already = streams.get(personId)?.getTracks() ?? [];
      streams.set(personId, new MediaStream([...already, track]));
    }
    this.set({ streams });
    await pc.setLocalDescription();
    await routesFound(pc);
    if (pc !== this.receiving) return;
    this.send({ type: "answer", sdp: pc.localDescription!.sdp });
  }
}
