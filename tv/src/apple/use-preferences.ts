import { useCallback, useState } from "react";
import { Settings } from "react-native";
import { readPreferences, type Preferences } from "./preferences";

const KEY = "preferences";

/** Settings stay on this Apple TV, as they stay in the browser elsewhere. */
export function usePreferences() {
  const [preferences, setPreferences] = useState(() =>
    readPreferences(Settings.get(KEY)),
  );
  const change = useCallback((changes: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...changes };
      Settings.set({ [KEY]: JSON.stringify(next) });
      return next;
    });
  }, []);
  return [preferences, change] as const;
}
