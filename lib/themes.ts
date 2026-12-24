/**
 * The looks a family can pick for the display. Mzizi is the normal one: a
 * seasonal theme only shows after someone chooses it, never by date.
 *
 * A theme's colours are custom properties under `[data-theme="<id>"]` in its
 * theme.css, next to its extra parts in components/themes. Its pictures are in
 * public/themes, with their origins in ORIGINS.md there. Settings and
 * sign-in always keep the normal look, so no theme can lock a family out.
 */
export const THEMES = [
  { id: "mzizi", name: "Mzizi" },
  { id: "african-christmas", name: "African Christmas" },
  { id: "new-year", name: "New Year's" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "mzizi";

/** Falls back to the normal look for a theme this version doesn't have. */
export function knownTheme(id: unknown): ThemeId {
  return THEMES.find((theme) => theme.id === id)?.id ?? DEFAULT_THEME;
}
