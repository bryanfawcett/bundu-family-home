"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MicOff } from "@/components/ui/icons";
import { gridColumns, type CallPerson } from "@/lib/calls/protocol";
import { cn } from "@/lib/utils";

function Tile({
  person,
  stream,
  muted,
  mirrored,
  onBlocked,
}: {
  person: CallPerson;
  stream?: MediaStream;
  muted: boolean;
  mirrored?: boolean;
  onBlocked?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    video.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        onBlocked?.();
      }
    });
    return () => {
      video.srcObject = null;
    };
  }, [stream, onBlocked]);

  const showPicture = Boolean(stream) && person.cameraOn;
  return (
    <li className="@container relative min-h-0 min-w-0 overflow-hidden rounded-2xl bg-stone-800">
      <video
        ref={videoRef}
        muted={muted}
        playsInline
        autoPlay
        className={cn(
          "h-full w-full object-cover",
          mirrored && "-scale-x-100",
          !showPicture && "invisible",
        )}
      />
      {!showPicture && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
        >
          <span className="flex aspect-square w-[30cqw] items-center justify-center rounded-full bg-tanzanite text-[14cqw] font-semibold text-stone-50">
            {(Array.from(person.name)[0] ?? "?").toUpperCase()}
          </span>
        </div>
      )}
      <p className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-full bg-stone-950/80 px-3 py-1 text-[clamp(1rem,5cqw,2.25rem)] font-semibold leading-snug text-stone-50">
        {!person.micOn && (
          <MicOff className="h-[1em] w-[1em] shrink-0" aria-label="Muted" />
        )}
        <span className="truncate">{person.name}</span>
      </p>
    </li>
  );
}

/** Everyone on the call, each as large as the screen allows. */
export function CallGrid({
  people,
  streams,
  muted = false,
  selfId,
  empty,
  onBlocked,
}: {
  people: CallPerson[];
  streams: ReadonlyMap<string, MediaStream>;
  /** No sound at all, for a TV. */
  muted?: boolean;
  /** This device's own picture is mirrored and never plays its own sound. */
  selfId?: string | null;
  empty?: ReactNode;
  onBlocked?: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 16, height: 9 });

  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setBox({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const columns = gridColumns(people.length, box.width, box.height);
  return (
    <div ref={boxRef} className="relative min-h-0 flex-1">
      {people.length === 0 ? (
        empty
      ) : (
        <ul
          aria-label="People on the call"
          className="absolute inset-0 grid auto-rows-fr gap-[1.2vmin]"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {people.map((person) => (
            <Tile
              key={person.id}
              person={person}
              stream={streams.get(person.id)}
              muted={muted || person.id === selfId}
              mirrored={person.id === selfId}
              onBlocked={onBlocked}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
