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
  Camera,
  CameraOff,
  Mic,
  MicOff,
  PhoneOff,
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
  "outline-none focus-visible:ring-4 focus-visible:ring-purple-300 focus-visible:ring-offset-2 focus-visible:ring-offset-stone-950";
const PRIMARY = `min-h-14 rounded-full bg-stone-50 px-8 text-lg font-semibold text-stone-950 disabled:opacity-50 ${FOCUS}`;

/** Enough for a tile on a TV. More would only cost data and battery. */
const MEDIA: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true },
  video: {
    facingMode: "user",
    width: { ideal: 640 },
    height: { ideal: 360 },
    frameRate: { ideal: 24 },
  },
};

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
  onChange,
}: {
  on: boolean;
  labels: [on: string, off: string];
  icons: [Icon, Icon];
  onChange: (on: boolean) => void;
}) {
  const Icon = on ? On : Off;
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={cn(
        "flex min-h-14 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-base font-semibold sm:flex-none sm:px-6",
        on ? "bg-stone-800 text-stone-50" : "bg-stone-50 text-stone-950",
        FOCUS,
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {on ? labels[0] : labels[1]}
    </button>
  );
}

interface Caller {
  name: string;
  media: MediaStream;
}

/** Before a call: see your own picture, then join. */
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

  useEffect(() => {
    if (!media) return;
    if (videoRef.current) videoRef.current.srcObject = media;
    return () => {
      if (!handedOver.current) stop(media);
    };
  }, [media]);

  const askForCamera = async () => {
    setAsking(true);
    setProblem(null);
    try {
      setMedia(await navigator.mediaDevices.getUserMedia(MEDIA));
    } catch (error) {
      setProblem(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "The camera and microphone are blocked. Allow them for this site in your browser's settings, then try again."
          : "The camera or microphone didn't start. Close other apps that use them, then try again.",
      );
    } finally {
      setAsking(false);
    }
  };

  const join = () => {
    if (!media || !name.trim()) return;
    handedOver.current = true;
    saveName(name.trim());
    onJoin({ name: name.trim(), media });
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
            {media && (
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
            )}
            <button
              type="button"
              onClick={media ? join : askForCamera}
              disabled={asking || (media !== null && !name.trim())}
              className={PRIMARY}
            >
              {media ? "Join the call" : "Turn on my camera"}
            </button>
            {problem && (
              <p role="alert" className="text-lg">
                {problem}
              </p>
            )}
            <p className="text-base text-stone-300">
              Only your family can join. Calls are never recorded.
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
  const [cameraOn, setCameraOn] = useState(true);
  useWakeLock(true);

  useEffect(() => {
    const handler = () => stop(media);
    window.addEventListener("pagehide", handler);
    return () => window.removeEventListener("pagehide", handler);
  }, [media]);

  const { status, problem, roster, id } = call;
  useEffect(() => {
    if (status === "full") {
      onLeave("The call is full. Try again when someone leaves.");
    } else if (status === "ended") {
      onLeave("The call has ended. Calls stop after four hours.");
    } else if (problem) {
      onLeave(CALL_PROBLEMS[problem]);
    }
  }, [status, problem, onLeave]);

  const change = (mic: boolean, camera: boolean) => {
    setMicOn(mic);
    setCameraOn(camera);
    client?.setDevices(mic, camera);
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
      <CallGrid people={[...others, self]} streams={streams} selfId={self.id} />
      <div className="flex justify-center gap-3">
        <Toggle
          on={micOn}
          labels={["Mute", "Unmute"]}
          icons={[Mic, MicOff]}
          onChange={(on) => change(on, cameraOn)}
        />
        <Toggle
          on={cameraOn}
          labels={["Hide me", "Show me"]}
          icons={[Camera, CameraOff]}
          onChange={(on) => change(micOn, on)}
        />
        <button
          type="button"
          onClick={() => onLeave()}
          className={`flex min-h-14 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-red-700 px-3 text-base font-semibold text-stone-50 sm:flex-none sm:px-6 ${FOCUS}`}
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

  const leave = useCallback(
    (reason?: string) => {
      setNotice(reason);
      if (caller) stop(caller.media);
      setCaller(null);
    },
    [caller],
  );

  return caller ? (
    <OnCall caller={caller} onLeave={leave} />
  ) : (
    <Lobby notice={notice} onJoin={setCaller} />
  );
}
