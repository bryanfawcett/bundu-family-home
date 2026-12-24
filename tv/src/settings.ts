import { useState } from "react";
import { clockDisagrees } from "../../lib/signage/daylight";
import { chosenPlace, fetchTowns, findPlaces, type Town } from "./apple/api";
import type { Place, Preferences } from "./apple/preferences";
import { useRefreshed } from "./apple/use-refreshed";

/** What the settings of a TV and of a phone have in common. */

export interface ChangeProps {
  preferences: Preferences;
  onChange: (changes: Partial<Preferences>) => void;
}

export const CLOCK_FORMATS = [
  { id: "12h", name: "12h" },
  { id: "24h", name: "24h" },
] as const;

const DAY = 24 * 60 * 60_000;

function about(place: Place): string {
  if (place.source === "fallback") {
    return `Your place could not be found, so this shows ${place.name}. Choose yours below.`;
  }
  if (clockDisagrees(new Date(), place)) {
    return `This shows ${place.name}, but the clock here is set for somewhere else. Choose your place below.`;
  }
  if (place.source === "gps") {
    return `This shows ${place.name}, where you are now.`;
  }
  return place.source === "ip"
    ? `This shows ${place.name}, a guess from your internet connection. If that isn't right, choose your place below.`
    : `This shows ${place.name}.`;
}

/** Choosing where this device is, for the weather and the light in the themes. */
export function usePlaceChoice(
  place: Place,
  onChange: ChangeProps["onChange"],
) {
  const towns = useRefreshed(fetchTowns, DAY).data ?? [];
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");

  const choose = (town: Town) => {
    onChange({ place: chosenPlace(town) });
    setFound([]);
    setWords("");
    setStatus(`Now showing ${town.name}.`);
  };

  const find = async () => {
    if (!words.trim()) return;
    setStatus("Looking...");
    setFound([]);
    try {
      const places = await findPlaces(words.trim());
      if (places.length === 1) return choose(places[0]);
      setFound(places);
      setStatus(
        places.length > 0
          ? "Which one is it?"
          : "No place found with that name.",
      );
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  const follow = () => {
    onChange({ place: null });
    setStatus("Now following your internet connection.");
  };

  return {
    about: about(place),
    towns,
    words,
    setWords,
    found,
    status,
    say: setStatus,
    choose,
    find: () => void find(),
    follow,
  };
}
