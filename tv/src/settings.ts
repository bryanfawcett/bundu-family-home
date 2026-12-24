import { useState } from "react";
import { clockDisagrees, couldBeHere } from "../../lib/signage/daylight";
import {
  chosenPlace,
  fetchOwnPlaces,
  fetchTowns,
  findPlaces,
  type Town,
} from "./apple/api";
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
  if (place.source === "home") {
    return "This shows the weather at your home, from your profile.";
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

const HALF_HOUR = 30 * 60_000;

/**
 * Choosing where this device is, for the weather and the light in the themes.
 * `followsHome` is for a device that shows the home in the profile on its own.
 */
export function usePlaceChoice(
  place: Place,
  onChange: ChangeProps["onChange"],
  followsHome: boolean,
) {
  const towns = useRefreshed(fetchTowns, DAY).data ?? [];
  const own = useRefreshed(fetchOwnPlaces, HALF_HOUR).data;
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");

  const choose = (town: Town) => {
    onChange({ place: chosenPlace(town) });
    setFound([]);
    setWords("");
    setStatus(`Now showing ${town.name}.`);
  };

  // Followed rather than copied, so that a new address reaches this device.
  const chooseHome = (home: Town) => {
    if (!followsHome || !couldBeHere(home)) return choose(home);
    onChange({ place: null });
    setFound([]);
    setStatus("Now showing your home.");
  };

  const ownPlaces = [
    ...(own?.home ? [{ ...own.home, choose: chooseHome }] : []),
    ...(own?.work ? [{ ...own.work, choose }] : []),
  ].map((each) => ({ name: each.name, choose: () => each.choose(each) }));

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
    setStatus("Now finding your place for you.");
  };

  return {
    about: about(place),
    towns,
    ownPlaces,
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
