import { useCallback, useState } from "react";
import { readPreferences, type Preferences } from "../apple/preferences";
import { readSaved, savePreferences } from "./storage";

/** Settings stay on this phone or tablet. */
export function usePreferences() {
  const [preferences, setPreferences] = useState(() =>
    readPreferences(readSaved()),
  );
  const change = useCallback((changes: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...changes };
      savePreferences(next);
      return next;
    });
  }, []);
  return [preferences, change] as const;
}
