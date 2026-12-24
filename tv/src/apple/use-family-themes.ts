import { useContext, useEffect, useState } from "react";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { fetchThemes } from "./api";
import { PausedContext } from "./use-refreshed";

const HALF_HOUR = 30 * 60_000;
const RETRY_MS = 60_000;

/**
 * The family's own themes. It is asked to look again when
 * settings open, so that a theme someone just uploaded is there to choose.
 */
export function useFamilyThemes(
  /** Asks again whenever this changes. */
  turn: unknown,
  onError: (error: unknown) => void,
): SavedTheme[] {
  const [themes, setThemes] = useState<SavedTheme[]>([]);
  const paused = useContext(PausedContext);
  useEffect(() => {
    if (paused) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      let next = HALF_HOUR;
      try {
        const found = await fetchThemes();
        if (!stopped) setThemes(found);
      } catch (error) {
        if (stopped) return;
        next = RETRY_MS;
        onError(error);
      }
      if (!stopped) timer = setTimeout(look, next);
    };
    void look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [turn, onError, paused]);
  return themes;
}
