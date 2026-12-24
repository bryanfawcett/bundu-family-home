import { useEffect, useRef, useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  // No-op: wake lock state is tracked internally
  void callback;
  return () => {};
}

/** Asks the browser to keep the screen on for as long as `enabled` is true. */
export function useWakeLock(enabled: boolean) {
  const isSupported =
    typeof navigator !== "undefined" && "wakeLock" in navigator;
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const activeRef = useRef(false);

  const isActive = useSyncExternalStore(
    subscribe,
    () => activeRef.current,
    () => false,
  );

  useEffect(() => {
    if (!isSupported || !enabled) return;

    async function acquire() {
      try {
        wakeLockRef.current = await navigator.wakeLock.request("screen");
        activeRef.current = true;
        wakeLockRef.current.addEventListener("release", () => {
          activeRef.current = false;
        });
      } catch {
        activeRef.current = false;
      }
    }

    acquire();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        acquire();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      wakeLockRef.current?.release();
    };
  }, [isSupported, enabled]);

  return { isSupported, isActive };
}
