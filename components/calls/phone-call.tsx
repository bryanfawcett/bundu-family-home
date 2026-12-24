"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  type Icon,
} from "@/components/ui/icons";
import { BOTTOM_NAV_CLEARANCE } from "@/components/ui/mzizi-bottom-nav";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import type { Joining } from "@/lib/calls/client";
import { CALL_PROBLEMS } from "@/lib/calls/problems";
import { MAX_NAME_LENGTH } from "@/lib/calls/protocol";
import { useCall } from "@/lib/hooks/use-call";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { cn } from "@/lib/utils";
import { CallGrid } from "./call-grid";

const FOCUS =
  "outline-none focus-visible:ring-4 focus-visible:ring-display-ring focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950";
const PRIMARY = `min-h-14 whitespace-nowrap rounded-full bg-stone-50 px-4 text-lg font-semibold text-stone-950 disabled:opacity-50 ${FOCUS}`;

const MICROPHONE = { echoCancellation: true, noiseSuppression: true };
/** Enough for a tile on a TV. More would only cost data and battery. */
const CAMERA = {
  facingMode: "user",
  width: { ideal: 640 },
  height: { ideal: 360 },
  frameRate: { ideal: 24 },
};

/** Why a camera or microphone didn't start, in words for the person. */
function mediaProblem(error: unknown, what: string) {
  return error instanceof DOMException && error.name === "NotAllowedError"
    ? `The ${what} is blocked. Allow it for this site in your browser's settings, then try again.`
    : `The ${what} didn't start. Close other apps that use it, then try again.`;
}

/** What the family calls the person who last joined on this device. */
const NAME_KEY = "bundu-family-caller-name";
const noSubscription = () => () => {};
function savedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}
function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Storage is blocked, so they type it again next time.
  }
}

const stop = (media: MediaStream) =>
  media.getTracks().forEach((track) => track.stop());

function Toggle({
  on,
  labels,
  icons: [On, Off],
  disabled,
  onChange,
}: {
  on: boolean;
  labels: [on: string, off: string];
  icons: [Icon, Icon];
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const Icon = on ? On : Off;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap py-2 sm:flex-row sm:gap-2 rounded-full px-3 text-base font-semibold sm:flex-none sm:px-6",
        on ? "bg-stone-800 text-stone-50" : "bg-stone-50 text-stone-950",
        FOCUS,
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {on ? labels[0] : labels[1]}
    </button>
  );
}

/** Whether this part of the page still shows, for answers that come late. */
function useStillHere() {
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  return here;
}

interface Caller {
  name: string;
  media: MediaStream;
}

/**
 * Before a call: a voice call starts at once, and a video call shows your own
 * picture first.
 */
function Lobby({
  notice,
  onJoin,
}: {
  notice?: string;
  onJoin: (caller: Caller) => void;
}) {
  const lastName = useSyncExternalStore(noSubscription, savedName, () => "");
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? lastName;
  const [media, setMedia] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const handedOver = useRef(false);
  const here = useStillHere();

  useEffect(() => {
    if (!media) return;
    if (videoRef.current) videoRef.current.srcObject = media;
    return () => {
      if (!handedOver.current) stop(media);
    };
  }, [media]);

  const join = (withMedia: MediaStream) => {
    handedOver.current = true;
    saveName(name.trim());
    onJoin({ name: name.trim(), media: withMedia });
  };

  const start = async (video: boolean) => {
    setAsking(true);
    setProblem(null);
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: MICROPHONE,
        ...(video && { video: CAMERA }),
      });
      // Nobody's microphone stays on after they went to another page.
      if (!here.current) return stop(opened);
      if (video) setMedia(opened);
      else join(opened);
    } catch (error) {
      setProblem(
        mediaProblem(error, video ? "camera or microphone" : "microphone"),
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-stone-950 text-stone-50">
      <AppHeader dark />
      <main
        id="main-content"
        className={cn(
          "flex flex-1 items-center justify-center px-6 py-8",
          BOTTOM_NAV_CLEARANCE,
        )}
      >
        <div className="grid w-full max-w-4xl items-center gap-8 md:grid-cols-2">
          <div className="aspect-video overflow-hidden rounded-2xl bg-stone-800">
            {media ? (
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                aria-label="Your camera"
                className="h-full w-full -scale-x-100 object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-center text-lg">
                Nobody can see or hear you yet.
              </div>
            )}
          </div>
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl leading-tight">Family call</h1>
            {notice && (
              <p role="alert" className="text-lg">
                {notice}
              </p>
            )}
            <label className="block text-lg">
              Your name
              <input
                autoComplete="given-name"
                maxLength={MAX_NAME_LENGTH}
                value={name}
                onChange={(event) => setTypedName(event.target.value)}
                className={`mt-2 block min-h-14 w-full rounded-2xl bg-stone-800 px-5 text-lg ${FOCUS}`}
              />
            </label>
            {media ? (
              <button
                type="button"
                onClick={() => join(media)}
                disabled={!name.trim()}
                className={PRIMARY}
              >
                Join the call
              </button>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => start(false)}
                  disabled={asking || !name.trim()}
                  className={`flex flex-1 items-center justify-center gap-2 ${PRIMARY}`}
                >
                  <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Voice call
                </button>
                <button
                  type="button"
                  onClick={() => start(true)}
                  disabled={asking || !name.trim()}
                  className={`flex flex-1 items-center justify-center gap-2 ${PRIMARY}`}
                >
                  <Video className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Video call
                </button>
              </div>
            )}
            {problem && (
              <p role="alert" className="text-lg">
                {problem}
              </p>
            )}
            <p className="text-base text-stone-300">
              It is the same call either way, and you can turn your camera on or
              off at any time. Only your family can join. Calls are never
              recorded.
            </p>
          </div>
        </div>
      </main>
      <AppNav dark />
    </div>
  );
}

function OnCall({
  caller,
  onLeave,
}: {
  caller: Caller;
  onLeave: (notice?: string) => void;
}) {
  const { name, media } = caller;
  const joining = useMemo<Joining>(
    () => ({ role: "person", ...caller }),
    [caller],
  );
  const { call, client } = useCall(joining);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(
    () => media.getVideoTracks().length > 0,
  );
  const [changingCamera, setChangingCamera] = useState(false);
  const [problem, setProblem] = useState("");
  useWakeLock(true);

  useEffect(() => {
    const handler = () => stop(media);
    window.addEventListener("pagehide", handler);
    return () => window.removeEventListener("pagehide", handler);
  }, [media]);

  const { status, roster, id } = call;
  useEffect(() => {
    if (status === "full") {
      onLeave("The call is full. Try again when someone leaves.");
    } else if (status === "ended") {
      onLeave("The call has ended. Calls stop after four hours.");
    } else if (call.problem) {
      onLeave(CALL_PROBLEMS[call.problem]);
    }
  }, [status, call.problem, onLeave]);

  const mute = (on: boolean) => {
    setMicOn(on);
    client?.setDevices(on, cameraOn);
  };

  const here = useStillHere();
  const switchCamera = async (on: boolean) => {
    setChangingCamera(true);
    setProblem("");
    try {
      const opened =
        on && (await navigator.mediaDevices.getUserMedia({ video: CAMERA }));
      // Nobody's camera stays on after they left the call.
      if (!here.current) return opened ? stop(opened) : undefined;
      client?.setCamera(opened ? opened.getVideoTracks()[0] : null);
      setCameraOn(on);
    } catch (error) {
      setProblem(mediaProblem(error, "camera"));
    } finally {
      setChangingCamera(false);
    }
  };

  const self = { id: id ?? "self", name, micOn, cameraOn, live: true };
  const others = roster.people.filter((person) => person.id !== id);
  const streams = new Map([...call.streams, [self.id, media]]);

  return (
    <main
      id="main-content"
      className="flex h-dvh flex-col gap-3 bg-stone-950 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] text-stone-50"
    >
      <h1 className="sr-only">Family call</h1>
      <p role="status" className="min-h-6 text-center text-base">
        {status !== "on-call"
          ? "Connecting"
          : roster.screens > 0
            ? `Showing on ${roster.screens} ${roster.screens === 1 ? "TV" : "TVs"}`
            : others.length === 0
              ? "Waiting for the others"
              : ""}
      </p>
      {problem && (
        <p role="alert" className="text-center text-base">
          {problem}
        </p>
      )}
      <CallGrid people={[...others, self]} streams={streams} selfId={self.id} />
      <div className="flex justify-center gap-3">
        <Toggle
          on={micOn}
          labels={["Mute", "Unmute"]}
          icons={[Mic, MicOff]}
          onChange={mute}
        />
        <Toggle
          on={cameraOn}
          labels={["Stop video", "Start video"]}
          icons={[Video, VideoOff]}
          disabled={changingCamera}
          onChange={(on) => void switchCamera(on)}
        />
        <button
          type="button"
          onClick={() => onLeave()}
          className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap py-2 sm:flex-row sm:gap-2 rounded-full bg-red-700 px-3 text-base font-semibold text-stone-50 sm:flex-none sm:px-6 ${FOCUS}`}
        >
          <PhoneOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          Leave
        </button>
      </div>
    </main>
  );
}

/** The family call on a phone, iPad or computer, which has the camera. */
export function PhoneCall() {
  const [caller, setCaller] = useState<Caller | null>(null);
  const [notice, setNotice] = useState<string>();

  const leave = useCallback((reason?: string) => {
    setNotice(reason);
    setCaller(null);
  }, []);
  // Also when they go back to another page in the middle of a call.
  useEffect(() => {
    if (caller) return () => stop(caller.media);
  }, [caller]);

  return caller ? (
    <OnCall caller={caller} onLeave={leave} />
  ) : (
    <Lobby notice={notice} onJoin={setCaller} />
  );
}
