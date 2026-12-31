import { useCallback, useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import type { Widget } from "expo-widgets";
import type { FamilyRoomView } from "../../../../lib/family/messages";
import { lightAt } from "../../../../lib/signage/daylight";
import { fetchWeather, SignedOutError, type Weather } from "../../apple/api";
import { timeText } from "../../apple/clock";
import { readPreferences, type Place } from "../../apple/preferences";
import { useNow } from "../../apple/use-now";
import { fetchOnCall, fetchRoom } from "../api";
import type { Open } from "../navigation";
import {
  forgetPerson,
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
  withLights,
  type FamilyDay,
  type SceneFacts,
  type WeatherFacts,
} from "./facts";
import { widgets } from "./layouts";
import { PICTURES, shareScenes } from "./pictures";

/** Keeps the widgets on the home and lock screen up to date. */

const TASK = "refresh-widgets";
/** Minutes. The phone itself decides when, and how often. */
const EVERY = 30;
/** Without a newer one, the widget stops showing the weather. */
const WEATHER_FRESH_MS = 6 * 3_600_000;

/** Who was on a call, and when the app last looked. */
let lastCall: { names: string[]; at: number } = { names: [], at: 0 };

/** Where the light in the pictures comes from. Null goes by the clock. */
let here: Place | null = readWidgetWeather()?.place ?? null;

/** iPhones get what comes later too. Android shows one until the app runs. */
function show<Facts extends object>(
  widget: Widget<Facts & SceneFacts>,
  entries: { date: Date; props: Facts }[],
) {
  const timeline = withLights(entries, here).map(({ date, props }) => ({
    date,
    props: { ...props, pictures: PICTURES },
  }));
  if (Platform.OS === "android") widget.updateSnapshot(timeline[0].props);
  else widget.updateTimeline(timeline);
}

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
    const props = familyFacts(room, calling && `${time}: ${calling}`);
    return show(widgets.family, [{ date: new Date(now), props }]);
  }
  show(widgets.family, [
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

const showWeather = (props: WeatherFacts) =>
  show(widgets.weather, [{ date: new Date(), props }]);

function weatherFacts(weather: Weather | null, place: string): WeatherFacts {
  const [today] = weather?.daily ?? [];
  return {
    temp: weather ? `${Math.round(weather.current.temp)}°` : "",
    condition: weather?.current.condition ?? "",
    range: today
      ? `${Math.round(today.high)}° / ${Math.round(today.low)}°`
      : "",
    place: weather ? place : "",
  };
}
const NO_WEATHER = weatherFacts(null, "");

const showCountdown = () =>
  show(
    widgets.countdown,
    countdownDays(readFamilyDay() ?? NEW_YEAR, new Date()),
  );

/** Signing out: nothing of the family stays on the home screen. */
export function clearWidgets() {
  showFamily(null, []);
  showWeather(NO_WEATHER);
  showCountdown();
}

async function refreshWeather() {
  if (!readPreferences(readSaved()).weather) return;
  const shown = readWidgetWeather();
  if (!shown) return;
  const { place } = shown;
  if (place) {
    const facts = weatherFacts(await fetchWeather(place), place.name);
    showWeather(facts);
    saveWidgetWeather({ place, facts, shownAt: Date.now() });
  } else {
    // Again, for the light.
    const isFresh = Date.now() - shown.shownAt < WEATHER_FRESH_MS;
    showWeather(isFresh ? shown.facts : NO_WEATHER);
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
  if (isSignedOut) {
    forgetPerson();
    clearWidgets();
  }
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
  const { lat, lon, name } = place;
  const now = useNow();
  const today = now.toDateString();
  const light = lightAt(now, place);
  // First, because the others draw with it.
  useEffect(() => {
    here = place;
  }, [place]);

  const calling = onCall?.join("\n");
  useEffect(() => {
    if (room) showFamily(room, calling?.split("\n").filter(Boolean));
  }, [room, calling, light]);

  useEffect(() => {
    if (weather === "off") return showWeather(NO_WEATHER);
    if (!weather) return;
    const facts = weatherFacts(weather, name);
    showWeather(facts);
    saveWidgetWeather({
      place: isOwnPosition ? null : { lat, lon, name },
      facts,
      shownAt: Date.now(),
    });
  }, [weather, lat, lon, name, isOwnPosition, light]);

  const [day, setDay] = useState(() => readFamilyDay() ?? NEW_YEAR);
  useEffect(() => void showCountdown(), [day, today, light]);

  useEffect(() => {
    void shareScenes()
      .then((isNew) => {
        if (!isNew) return;
        for (const widget of Object.values(widgets)) widget.reload();
      })
      .catch(() => {});
  }, []);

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
