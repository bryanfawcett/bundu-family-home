import { useEffect, useState } from "react";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { fetchThemes } from "./api";

const HALF_HOUR = 30 * 60_000;
const RETRY_MS = 60_000;

/**
 * The family's own themes. It asks again when settings open, so that a theme
 * someone just uploaded is there to choose, and keeps the last answer.
 */
export function useFamilyThemes(
  settingsOpen: boolean,
  onError: (error: unknown) => void,
): SavedTheme[] {
  const [themes, setThemes] = useState<SavedTheme[]>([]);
  useEffect(() => {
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
  }, [settingsOpen, onError]);
  return themes;
}
