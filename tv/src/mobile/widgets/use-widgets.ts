import { useCallback, useEffect, useState } from "react";
import { Linking, Platform, useColorScheme } from "react-native";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import type { FamilyRoomView } from "../../../../lib/family/messages";
import { fetchWeather, SignedOutError, type Weather } from "../../apple/api";
import { timeText } from "../../apple/clock";
import { readPreferences, type Place } from "../../apple/preferences";
import { useNow } from "../../apple/use-now";
import { fetchOnCall, fetchRoom } from "../api";
import type { Open } from "../navigation";
import {
  readFamilyDay,
  readSaved,
  readWidgetWeather,
  saveFamilyDay,
  saveWidgetWeather,
} from "../storage";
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
/** Without a newer one, the widget stops showing the weather. */
const WEATHER_FRESH_MS = 6 * 3_600_000;

/** Who was on a call, and when the app last looked. */
let lastCall: { names: string[]; at: number } = { names: [], at: 0 };

function showFamily(room: FamilyRoomView | null, onCall?: string[]) {
  const now = Date.now();
  if (onCall) lastCall = { names: onCall, at: now };
  const { names, at } = lastCall;
  const isFresh = names.length > 0 && now - at < CALL_FRESH_MS;
  const calling = isFresh ? onCallText(names) : "";
  if (Platform.OS === "android") {
    // Android keeps showing it until the app runs again, so it gets the time.
    const { clockFormat } = readPreferences(readSaved());
    const time = timeText(new Date(at), clockFormat);
    return widgets.family.updateSnapshot(
      familyFacts(room, calling && `${time}: ${calling}`),
    );
  }
  widgets.family.updateTimeline([
    { date: new Date(now), props: familyFacts(room, calling) },
    // The app may not run again to say that the call is over.
    ...(calling
      ? [
          {
            date: new Date(at + CALL_FRESH_MS),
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

async function refreshWeather() {
  if (!readPreferences(readSaved()).weather) return;
  const shown = readWidgetWeather();
  if (shown?.place) {
    const { place } = shown;
    showWeather(await fetchWeather(place), place.name);
    saveWidgetWeather({ place, shownAt: Date.now() });
  } else if (shown && Date.now() - shown.shownAt > WEATHER_FRESH_MS) {
    showWeather(null, "");
  }
}

async function refresh() {
  showCountdown();
  const results = await Promise.allSettled([
    Promise.all([fetchRoom(1), fetchOnCall()]).then((now) =>
      showFamily(...now),
    ),
    refreshWeather(),
  ]);
  // Someone ended this phone's sign-in from elsewhere.
  const isSignedOut = results.some(
    (result) =>
      result.status === "rejected" && result.reason instanceof SignedOutError,
  );
  if (isSignedOut) clearWidgets();
}

TaskManager.defineTask(TASK, async () => {
  await refresh();
  return BackgroundTask.BackgroundTaskResult.Success;
});

/** The link that started the app counts once, also for the next person. */
let hasStarted = false;

export function useWidgets({
  room,
  onCall,
  weather,
  place,
  isOwnPosition,
  open,
}: {
  room: FamilyRoomView | null;
  /** Null while the app isn't looking. */
  onCall: string[] | null;
  /** Null until it is known. */
  weather: Weather | null | "off";
  place: Place;
  isOwnPosition: boolean;
  open: Open;
}) {
  const calling = onCall?.join("\n");
  useEffect(() => {
    if (room) showFamily(room, calling?.split("\n").filter(Boolean));
  }, [room, calling]);

  const { lat, lon, name } = place;
  useEffect(() => {
    if (weather === "off") return showWeather(null, "");
    if (!weather) return;
    showWeather(weather, name);
    saveWidgetWeather({
      place: isOwnPosition ? null : { lat, lon, name },
      shownAt: Date.now(),
    });
  }, [weather, lat, lon, name, isOwnPosition]);

  const [day, setDay] = useState(() => readFamilyDay() ?? NEW_YEAR);
  const today = useNow().toDateString();
  useEffect(showCountdown, [day, today]);

  // Android draws them again only when asked, also for day and night colours.
  const colours = useColorScheme();
  useEffect(() => {
    if (Platform.OS !== "android") return;
    for (const widget of Object.values(widgets)) widget.reload();
  }, [colours]);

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
    if (!hasStarted) void Linking.getInitialURL().then(follow);
    hasStarted = true;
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
