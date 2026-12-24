/**
 * What the display tells the Google TV app (tv/) it is running inside. The app
 * reads the same shapes in tv/src/home.ts.
 */
export type TvAppMessage =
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
