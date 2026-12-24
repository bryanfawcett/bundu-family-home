import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const isPhoneApp = () => "BunduFamilyApp" in window;

/**
 * True in a page that the phone or tablet app shows inside itself. The app has
 * its own navigation and way back (tv/src/mobile/site-page.tsx).
 */
export function usePhoneApp() {
  return useSyncExternalStore(subscribe, isPhoneApp, () => false);
}
