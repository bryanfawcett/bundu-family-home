import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, TVEventControl, useTVEventHandler } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { HOLD_SCREEN_MS, SAVER_AFTER_MS } from "../screen-saver";
import { SAMPLE } from "./sample";

/** Sooner in the sample build, where someone is waiting to see it. */
const START_AFTER_MS = SAMPLE ? 40_000 : SAVER_AFTER_MS;

/**
 * Back on the remote, for as long as there is something to go back from. With
 * null, Back leaves for the Apple TV's home screen, which Apple requires.
 */
export function useBack(goBack: (() => void) | null) {
  useEffect(() => {
    if (!goBack) return;
    TVEventControl.enableTVMenuKey();
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      goBack();
      return true;
    });
    return () => {
      back.remove();
      TVEventControl.disableTVMenuKey();
    };
  }, [goBack]);
}

export function useKeepAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    void activateKeepAwakeAsync();
    return () => void deactivateKeepAwake();
  }, [on]);
}

/** True when nobody has touched the remote for `after` milliseconds. */
export function useIdle(after: number) {
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const restart = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), after);
  }, [after]);
  const wake = useCallback(() => {
    setIdle(false);
    restart();
  }, [restart]);

  useEffect(() => {
    restart();
    return () => clearTimeout(timer.current);
  }, [restart]);

  useTVEventHandler(
    useCallback(
      ({ eventType }) => {
        // These two follow the highlight, which the app moves by itself too.
        if (eventType !== "focus" && eventType !== "blur") wake();
      },
      [wake],
    ),
  );
  return [idle, wake] as const;
}

/** The screen saver, and whether it still keeps the TV from sleeping. */
export function useScreenSaver(enabled: boolean) {
  const [idle, wake] = useIdle(START_AFTER_MS);
  const [rested, setRested] = useState(false);
  const showing = enabled && idle;

  useEffect(() => {
    if (!showing) return;
    const timer = setTimeout(() => setRested(true), HOLD_SCREEN_MS);
    return () => {
      clearTimeout(timer);
      setRested(false);
    };
  }, [showing]);

  return { showing, holdsScreen: showing && !rested, wake };
}
