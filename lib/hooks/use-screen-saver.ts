import { useEffect, useState, useSyncExternalStore } from "react";
import { HOLD_SCREEN_MS, SAVER_AFTER_MS } from "@/lib/signage/screen-saver";

/**
 * When the screen saver started, or null. Kept for the session because the
 * display reloads every half hour, and that must not count as someone.
 */
const STARTED_KEY = "bundu-screen-saver-started";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getStart = () => Number(sessionStorage.getItem(STARTED_KEY)) || null;

function setStart(start: number | null) {
  if (start === null) sessionStorage.removeItem(STARTED_KEY);
  else sessionStorage.setItem(STARTED_KEY, String(start));
  for (const listener of listeners) listener();
}

const EVENTS = ["keydown", "mousedown", "mousemove", "touchstart"] as const;

/** Shows the screen saver once nobody has touched the display for a while. */
export function useScreenSaver(enabled: boolean) {
  const startedAt = useSyncExternalStore(subscribe, getStart, () => null);
  /** The run that has kept the screen on for long enough. */
  const [finishedHold, setFinishedHold] = useState<number | null>(null);
  const showing = enabled && startedAt !== null;

  useEffect(() => {
    if (!enabled || showing) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setStart(Date.now()), SAVER_AFTER_MS);
    };
    wait();
    for (const event of EVENTS) window.addEventListener(event, wait);
    return () => {
      clearTimeout(timer);
      for (const event of EVENTS) window.removeEventListener(event, wait);
    };
  }, [enabled, showing]);

  useEffect(() => {
    if (!showing) return;
    // The key that wakes the display must not also press something on it.
    const wake = (event: Event) => {
      if (event.type === "mousemove") {
        // Browsers send one of these, without movement, when the page changes.
        const { movementX, movementY } = event as MouseEvent;
        if (!movementX && !movementY) return;
      }
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
      setStart(null);
    };
    const options = { capture: true, passive: false };
    for (const event of EVENTS) window.addEventListener(event, wake, options);
    return () => {
      for (const event of EVENTS) {
        window.removeEventListener(event, wake, options);
      }
    };
  }, [showing]);

  useEffect(() => {
    if (!showing) return;
    const timer = setTimeout(
      () => setFinishedHold(startedAt),
      Math.max(0, startedAt + HOLD_SCREEN_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [showing, startedAt]);

  return { showing, holdsScreen: showing && finishedHold !== startedAt };
}
