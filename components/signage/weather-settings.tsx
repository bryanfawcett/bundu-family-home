"use client";

import { useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { BUTTON, INPUT, SettingsCard } from "@/components/ui/settings-parts";
import { clockDisagrees, couldBeHere } from "@/lib/signage/daylight";
import {
  canLocate,
  detectSignageLocation,
  locateHere,
  NotAllowedError,
  withTimeZone,
} from "@/lib/signage/detect-location";
import { approximate, type SignageLocation } from "@/lib/signage/location";
import { useSignageStore } from "@/lib/stores/signage-store";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

interface Town {
  name: string;
  lat: number;
  lon: number;
}

/** As many as fit in a row beside each other, so up and down skip a few. */
const PER_ROW = 3;

async function townsHere(): Promise<Town[]> {
  const res = await fetch(withTimeZone("/api/signage/towns"));
  if (!res.ok) throw new Error(`Towns: ${res.status}`);
  return res.json();
}

interface OwnPlaces {
  home: Town | null;
  work: Town | null;
}

/** The home and work in the profile of whoever is signed in here. */
async function placesOfMine(): Promise<OwnPlaces> {
  const res = await fetch("/api/signage/own-places");
  if (!res.ok) throw new Error(`Own places: ${res.status}`);
  return res.json();
}

/** Looks a typed place up, suburbs too. */
async function findPlaces(words: string): Promise<Town[]> {
  const res = await fetch(`/api/signage/places?q=${encodeURIComponent(words)}`);
  if (!res.ok) throw new Error(`Places: ${res.status}`);
  return res.json();
}

function about(location: SignageLocation | null): string {
  if (!location) return "Your place is not known yet. Choose it below.";
  if (location.source === "fallback") {
    return `Your place could not be found, so this shows ${location.name}. Choose yours below.`;
  }
  if (location.source === "home") {
    return "This shows the weather at your home, from your profile.";
  }
  if (clockDisagrees(new Date(), location)) {
    return `This shows ${location.name}, but the clock here is set for somewhere else. Choose your place below.`;
  }
  return location.source === "ip"
    ? `This shows ${location.name}, a guess from your internet connection. If that isn't right, choose your place below.`
    : `This shows ${location.name}.`;
}

/** Where this device is, for the weather and for the light in the themes. */
export function WeatherSettings() {
  const location = useSignageStore((s) => s.weatherLocation);
  const setLocation = useSignageStore((s) => s.setWeatherLocation);
  const { data: towns = [] } = useQuery({
    queryKey: ["towns"],
    queryFn: townsHere,
    staleTime: Infinity,
  });
  const { data: mine } = useQuery({
    queryKey: ["own-places"],
    queryFn: placesOfMine,
  });
  const inBrowser = useSyncExternalStore(subscribe, canLocate, () => false);
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");

  // Someone's own choice is kept: the display never looks again over it.
  const choose = ({ name, lat, lon }: Town) => {
    setLocation(
      approximate({ name: name.split(", ")[0], lat, lon, source: "manual" }),
    );
    setFound([]);
    setWords("");
    setStatus(`Now showing ${name}.`);
  };

  /** A TV follows the home in the profile, so a new address reaches it. */
  const chooseHome = (home: Town) => {
    if (inBrowser || !couldBeHere(home)) return choose(home);
    setLocation({ ...home, source: "home" });
    setFound([]);
    setStatus("Now showing your home.");
  };

  const search = async () => {
    if (!words.trim()) return;
    setStatus("Looking...");
    setFound([]);
    try {
      const places = await findPlaces(words);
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

  const locate = async () => {
    setFound([]);
    setStatus("Looking...");
    try {
      const here = await locateHere();
      setLocation(here);
      setStatus(`Now showing ${here.name}.`);
    } catch (error) {
      setStatus(
        error instanceof NotAllowedError
          ? "This browser isn't sharing its location. Type your place instead."
          : "This device doesn't know where it is. Type your place instead.",
      );
    }
  };

  const findForMe = async () => {
    setStatus("Looking...");
    let answer = "Couldn't find it. Choose your place below.";
    // Whichever comes last is the closer one.
    await detectSignageLocation((place) => {
      if (place.source === "fallback") return;
      setLocation(place);
      answer = "";
    });
    setStatus(answer);
  };

  return (
    <>
      <SettingsCard title="Your place" description={about(location)}>
        <p>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own.
        </p>
        {(mine?.home || mine?.work) && (
          <div data-remote-row className="flex gap-3">
            {mine.home && (
              <button
                type="button"
                aria-pressed={location?.name === mine.home.name}
                onClick={() => chooseHome(mine.home!)}
                className={BUTTON.outline}
              >
                Home
              </button>
            )}
            {mine.work && (
              <button
                type="button"
                aria-pressed={location?.name === mine.work.name}
                onClick={() => choose(mine.work!)}
                className={BUTTON.outline}
              >
                Work
              </button>
            )}
          </div>
        )}
        {inBrowser && (
          <div className="space-y-2">
            <button
              type="button"
              data-remote-row
              onClick={() => void locate()}
              className={BUTTON.outline}
            >
              Use my location
            </button>
            <p className="text-sm text-muted-foreground">
              Your browser will ask first. It gives the weather for your part of
              town, and only this device keeps it, to about a kilometre.
            </p>
          </div>
        )}
        {!inBrowser && location?.source === "manual" && (
          <button
            type="button"
            data-remote-row
            onClick={() => void findForMe()}
            className={BUTTON.outline}
          >
            Find my place for me
          </button>
        )}
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <label htmlFor="weather-location" className="block font-medium">
            Type a suburb, town or city
          </label>
          <div data-remote-row className="flex gap-3">
            <input
              id="weather-location"
              type="text"
              value={words}
              onChange={(e) => setWords(e.target.value)}
              placeholder="Suburb, town or city"
              className={cn(INPUT, "flex-1")}
            />
            <button type="submit" className={BUTTON.primary}>
              Find
            </button>
          </div>
        </form>
        <div role="status">{status}</div>
        {found.map((place) => (
          <button
            key={place.name}
            type="button"
            data-remote-row
            onClick={() => choose(place)}
            className={cn(BUTTON.outline, "w-full justify-start text-left")}
          >
            {place.name}
          </button>
        ))}
      </SettingsCard>
      {towns.length > 0 && (
        <SettingsCard
          title="Or pick a town near you"
          description="These are the biggest towns in your country. The closest one is fine."
        >
          <Towns
            towns={towns}
            chosen={location?.source === "manual" ? location.name : undefined}
            onChoose={choose}
          />
        </SettingsCard>
      )}
    </>
  );
}

function Towns({
  towns,
  chosen,
  onChoose,
}: {
  towns: Town[];
  chosen?: string;
  onChoose: (town: Town) => void;
}) {
  const rows = Array.from(
    { length: Math.ceil(towns.length / PER_ROW) },
    (_, i) => towns.slice(i * PER_ROW, (i + 1) * PER_ROW),
  );
  return (
    <div data-remote-grid className="space-y-3">
      {rows.map((row) => (
        <div
          key={row[0].name}
          data-remote-row
          className="grid grid-cols-3 gap-3 max-sm:grid-cols-1"
        >
          {row.map((town) => (
            <button
              key={town.name}
              type="button"
              aria-pressed={town.name === chosen}
              onClick={() => onChoose(town)}
              className={cn(
                town.name === chosen ? BUTTON.primary : BUTTON.outline,
                "py-2 leading-tight",
              )}
            >
              {town.name}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
