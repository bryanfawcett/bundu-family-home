/**
 * What the display tells the Google TV app (tv/) it is running inside. The app
 * reads the same shapes in tv/src/home.ts.
 */
export type TvAppMessage =
  | { type: "ready" }
  | { type: "settings"; open: boolean }
  | { type: "keep-awake"; on: boolean };

interface TvAppWindow {
  ReactNativeWebView?: { postMessage: (message: string) => void };
}

export function isTvApp(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as TvAppWindow).ReactNativeWebView)
  );
}

/** Does nothing in an ordinary browser. */
export function tellTvApp(message: TvAppMessage) {
  (window as TvAppWindow).ReactNativeWebView?.postMessage(
    JSON.stringify(message),
  );
}

/**
 * Takes the app's opening picture away. Call it when a screen first has
 * something to show; it waits until that is drawn, so nothing blank is seen.
 */
export function tellTvAppReady() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => tellTvApp({ type: "ready" })),
  );
}
