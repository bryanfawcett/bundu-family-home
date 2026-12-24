"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BUTTON, INPUT, SettingsCard } from "@/components/ui/settings-parts";
import { clockDisagrees } from "@/lib/signage/daylight";
import { detectSignageLocation } from "@/lib/signage/detect-location";
import { approximate, type SignageLocation } from "@/lib/signage/location";
import { useSignageStore } from "@/lib/stores/signage-store";
import { cn } from "@/lib/utils";

interface Town {
  name: string;
  lat: number;
  lon: number;
}

/** As many as fit in a row beside each other, so up and down skip a few. */
const PER_ROW = 3;

async function townsHere(): Promise<Town[]> {
  const res = await fetch("/api/signage/towns");
  if (!res.ok) throw new Error(`Towns: ${res.status}`);
  return res.json();
}

/** Looks a typed place up on OpenStreetMap. */
async function findPlaces(words: string): Promise<Town[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(words)}&format=json&limit=5&layer=address`,
  );
  const found: { lat: string; lon: string; display_name: string }[] =
    await res.json();
  const places = found.map(({ lat, lon, display_name }) => {
    const parts = display_name.split(", ");
    return {
      // "Springfield, Illinois, United States" tells two towns apart.
      name: [...new Set([parts[0], ...parts.slice(-2)])].join(", "),
      lat: Number(lat),
      lon: Number(lon),
    };
  });
  return places.filter(
    (one, i) => places.findIndex((other) => other.name === one.name) === i,
  );
}

function about(location: SignageLocation | null): string {
  if (!location) return "Your place is not known yet. Choose it below.";
  if (location.source === "fallback") {
    return `Your place could not be found, so this shows ${location.name}. Choose yours below.`;
  }
  if (clockDisagrees(new Date(), location)) {
    return `This shows ${location.name}, but the clock here is set for somewhere else. Choose your place below.`;
  }
  return location.source === "ip"
    ? `This shows ${location.name}, a guess from your internet connection. If you live somewhere else, choose your place below.`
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
        {location?.source === "manual" && (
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
            Type a town or city
          </label>
          <div data-remote-row className="flex gap-3">
            <input
              id="weather-location"
              type="text"
              value={words}
              onChange={(e) => setWords(e.target.value)}
              placeholder="Town or city"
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
