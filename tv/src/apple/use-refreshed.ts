import { createContext, useContext, useEffect, useState } from "react";

const RETRY_MS = 60_000;

/** True while the family's website is open over the app, which then asks nothing. */
export const PausedContext = createContext(false);

/**
 * Loads something, keeps it fresh, and holds on to the last answer when a
 * later one fails. `load` must stay the same function between renders.
 */
export function useRefreshed<T>(
  load: (() => Promise<T>) | null,
  every: number,
  onError?: (error: unknown) => void,
): { data: T | null; failed: boolean } {
  const [result, setResult] = useState<{ from: unknown; data: T | null }>({
    from: null,
    data: null,
  });

  const paused = useContext(PausedContext);
  useEffect(() => {
    if (!load || paused) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const run = async () => {
      let next = every;
      try {
        const data = await load();
        if (!stopped) setResult({ from: load, data });
      } catch (error) {
        if (stopped) return;
        next = Math.min(every, RETRY_MS);
        setResult((last) =>
          last.from === load ? last : { from: load, data: null },
        );
        onError?.(error);
      }
      if (!stopped) timer = setTimeout(run, next);
    };
    void run();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [load, every, onError, paused]);

  const current = result.from === load;
  return {
    data: current ? result.data : null,
    failed: load !== null && current && result.data === null,
  };
}
