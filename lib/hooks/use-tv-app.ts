import { useSyncExternalStore } from "react";
import { isTvApp } from "@/lib/signage/tv-app";

const subscribe = () => () => {};

/** True inside the Google TV app. The server always renders for a browser. */
export function useTvApp() {
  return useSyncExternalStore(subscribe, isTvApp, () => false);
}
