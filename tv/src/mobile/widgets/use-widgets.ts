import { useCallback, useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import type { FamilyRoomView } from "../../../../lib/family/messages";
import { fetchPlace, fetchWeather, type Weather } from "../../apple/api";
import { readPreferences } from "../../apple/preferences";
import { useNow } from "../../apple/use-now";
import { fetchOnCall, fetchRoom } from "../api";
import type { Open } from "../navigation";
import { readFamilyDay, readSaved, saveFamilyDay } from "../storage";
import { onCallText } from "../words";
import {
  CALL_FRESH_MS,
  countdownDays,
  familyFacts,
  NEW_YEAR,
  pageOfLink,
  type FamilyDay,
} from "./facts";
import { widgets } from "./layouts";

/** Keeps the widgets on the home and lock screen up to date. */

const TASK = "refresh-widgets";
/** Minutes. The phone itself decides when, and how often. */
const EVERY = 30;

function showFamily(room: FamilyRoomView | null, onCall: string[]) {
  const calling = onCall.length ? onCallText(onCall) : "";
  const facts = familyFacts(room, calling);
  if (Platform.OS === "android") return widgets.family.updateSnapshot(facts);
  const now = Date.now();
  widgets.family.updateTimeline([
    { date: new Date(now), props: facts },
    // The app may not run again to say that the call is over.
    ...(calling
      ? [
          {
            date: new Date(now + CALL_FRESH_MS),
            props: familyFacts(room, ""),
          },
        ]
      : []),
  ]);
}

function showWeather(weather: Weather | null, place: string) {
  const [today] = weather?.daily ?? [];
  widgets.weather.updateSnapshot({
    temp: weather ? `${Math.round(weather.current.temp)}°` : "",
    condition: weather?.current.condition ?? "",
    range: today
      ? `${Math.round(today.high)}° / ${Math.round(today.low)}°`
      : "",
    place: weather ? place : "",
  });
}

function showCountdown() {
  const days = countdownDays(readFamilyDay() ?? NEW_YEAR, new Date());
  if (Platform.OS === "android") {
    return widgets.countdown.updateSnapshot(days[0].props);
  }
  widgets.countdown.updateTimeline(days);
}

/** Signing out: nothing of the family stays on the home screen. */
export function clearWidgets() {
  showFamily(null, []);
  showWeather(null, "");
  showCountdown();
}

async function refresh() {
  showCountdown();
  const { place: chosen, weather } = readPreferences(readSaved());
  await Promise.allSettled([
    Promise.all([fetchRoom(1), fetchOnCall()]).then(([room, onCall]) =>
      showFamily(room, onCall),
    ),
    weather &&
      Promise.resolve(chosen ?? fetchPlace()).then(async (place) =>
        showWeather(await fetchWeather(place), place.name),
      ),
  ]);
}

TaskManager.defineTask(TASK, async () => {
  await refresh();
  return BackgroundTask.BackgroundTaskResult.Success;
});

export function useWidgets({
  room,
  onCall,
  weather,
  place,
  open,
}: {
  room: FamilyRoomView | null;
  /** Undefined while the app isn't looking. */
  onCall?: string[];
  weather: Weather | null;
  place: string;
  open: Open;
}) {
  const calling = onCall?.join("\n");
  useEffect(() => {
    showFamily(room, calling ? calling.split("\n") : []);
  }, [room, calling]);

  useEffect(() => showWeather(weather, place), [weather, place]);

  const [day, setDay] = useState(() => readFamilyDay() ?? NEW_YEAR);
  const today = useNow().toDateString();
  useEffect(showCountdown, [day, today]);

  useEffect(() => {
    void BackgroundTask.registerTaskAsync(TASK, {
      minimumInterval: EVERY,
    }).catch(() => {});
    return () => void BackgroundTask.unregisterTaskAsync(TASK).catch(() => {});
  }, []);

  useEffect(() => {
    const follow = (url?: string | null) => {
      const page = pageOfLink(url);
      if (page) open(page);
    };
    void Linking.getInitialURL().then(follow);
    const tapped = Linking.addEventListener("url", ({ url }) => follow(url));
    return () => tapped.remove();
  }, [open]);

  const chooseDay = useCallback((next: FamilyDay) => {
    saveFamilyDay(next);
    setDay(next);
  }, []);
  return { day, chooseDay };
}

export type WidgetSettings = ReturnType<typeof useWidgets>;
