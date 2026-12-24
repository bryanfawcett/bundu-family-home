/**
 * A first guess from the browser's name, so the right sign-in screen is there
 * from the start. Inside the page, isTvApp() knows for certain.
 */
export type ScreenKind = "web-view" | "tv-browser" | "browser";

/** Android names a page shown inside an app, which is how the TV app shows us. */
const WEB_VIEW = /;\s*wv\)/;
const TV =
  /android tv|google ?tv|smart-?tv|hbbtv|web0s|netcast|bravia|crkey|\baft[a-z]/i;

export function guessScreenKind(userAgent: string | null): ScreenKind {
  if (!userAgent) return "browser";
  if (WEB_VIEW.test(userAgent)) return "web-view";
  return TV.test(userAgent) ? "tv-browser" : "browser";
}
