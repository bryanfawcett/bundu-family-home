import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
/** The phone and tablet app exists only for Apple devices and Android. */
const isAppleApp = () =>
  "BunduFamilyApp" in window && !/Android/.test(navigator.userAgent);

/**
 * True in a page that the iPhone and iPad app shows inside itself. Apple's
 * review counts such a page as part of the app: no test versions (guideline
 * 2.2), no other phone systems (2.3.10), and only data we may show (5.2.2).
 */
export function useAppleApp() {
  return useSyncExternalStore(subscribe, isAppleApp, () => false);
}
