"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { CALL_PROBLEMS } from "@/lib/calls/problems";
import { CALL_PATH } from "@/lib/calls/protocol";
import type { Joining } from "@/lib/calls/client";
import { useCall } from "@/lib/hooks/use-call";
import { useWakeLock } from "@/lib/hooks/use-wake-lock";
import { tellTvApp } from "@/lib/signage/tv-app";
import { CallGrid } from "./call-grid";

const SCREEN: Joining = { role: "screen" };

const goBack = () => window.location.replace(DISPLAY_PATH);

const PROBLEMS = {
  full: {
    title: "Too many TVs are showing this call",
    detail: "Close the call on another TV, then try again.",
  },
  ended: {
    title: "This call has ended",
    detail: "Calls stop on their own after four hours.",
  },
};
const UNAVAILABLE = "The family call isn't available right now";

/**
 * The family call on the big screen. It has no camera or microphone and makes
 * no sound: those stay on the phone or iPad in front of each person, which
 * can then cancel its own echo.
 */
export function TvCall() {
  const { call } = useCall(SCREEN);
  const [blocked, setBlocked] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useWakeLock(true);

  const { people } = call.roster;
  const problem = call.problem
    ? { title: UNAVAILABLE, detail: CALL_PROBLEMS[call.problem] }
    : call.status === "full" || call.status === "ended"
      ? PROBLEMS[call.status]
      : null;

  useEffect(() => {
    // The TV app then sends Back here as Escape instead of closing itself.
    tellTvApp({ type: "settings", open: true });
    tellTvApp({ type: "keep-awake", on: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") goBack();
      // One control, so it keeps the focus whichever arrow is pressed.
      if (event.key.startsWith("Arrow")) buttonRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const failed = problem !== null;
  useEffect(() => buttonRef.current?.focus(), [failed]);

  const handleBlocked = useCallback(() => setBlocked(true), []);
  const handlePress = () => {
    if (!blocked) return goBack();
    setBlocked(false);
    for (const video of document.querySelectorAll("video")) {
      void video.play();
    }
  };

  if (problem) {
    return (
      <ProblemScreen
        {...problem}
        actions={[
          { label: "Try again", onSelect: () => window.location.reload() },
          { label: "Back to the display", href: DISPLAY_PATH },
        ]}
      />
    );
  }

  return (
    <main
      id="main-content"
      className="flex h-dvh flex-col gap-[2vmin] bg-stone-950 px-[4vmin] py-[3.5vmin] text-stone-50"
    >
      <h1 className="sr-only">Family call</h1>
      <CallGrid
        people={people}
        streams={call.streams}
        muted
        onBlocked={handleBlocked}
        empty={
          call.status === "on-call" && (
            <div className="flex h-full items-center justify-center gap-[7vmin]">
              <div className="aspect-square w-[46vmin] shrink-0 rounded-2xl bg-stone-50 p-[3vmin]">
                <QRCodeSVG
                  value={`${window.location.origin}${CALL_PATH}`}
                  title="Link to join from a phone or iPad"
                  className="h-full w-full"
                />
              </div>
              <div className="max-w-[80vmin]">
                <p className="text-[7vmin] font-semibold leading-tight">
                  Nobody is here yet
                </p>
                <p className="mt-[3vmin] text-[3.8vmin] leading-normal">
                  Scan this with a phone or iPad, or open{" "}
                  <strong>home.bundu.family/calls</strong>. Everyone who joins
                  shows up here.
                </p>
              </div>
            </div>
          )
        }
      />
      <div className="flex min-h-12 items-center justify-between gap-6 text-[clamp(1.125rem,3vmin,2.75rem)]">
        <p role="status">
          {call.status === "reconnecting"
            ? "Connecting again"
            : people.length > 0
              ? "Sound comes from the phone or iPad. Join at home.bundu.family/calls"
              : ""}
        </p>
        <button
          ref={buttonRef}
          type="button"
          onClick={handlePress}
          className="min-h-12 shrink-0 rounded-full bg-stone-50 px-[1.4em] py-[0.4em] font-semibold text-stone-950 outline-none focus:ring-4 focus:ring-display-ring focus:ring-offset-4 focus:ring-offset-stone-950"
        >
          {blocked ? "Press OK to start the pictures" : "Close the call"}
        </button>
      </div>
    </main>
  );
}
