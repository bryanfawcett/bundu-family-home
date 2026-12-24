import { isFamilyThemeId, type FamilyThemeId } from "./family-themes/theme";

/**
 * The looks a family can pick for the display. Mzizi is the normal one: a
 * seasonal theme only shows after someone chooses it, never by date.
 *
 * A theme's colours are custom properties under `[data-theme="<id>"]` in its
 * theme.css, next to its extra parts in components/themes. Its pictures are in
 * public/themes, with their origins in ORIGINS.md there. Settings and
 * sign-in always keep the normal look, so no theme can lock a family out.
 *
 * A family can also upload its own: see lib/family-themes.
 */
export const THEMES = [
  { id: "mzizi", name: "Mzizi" },
  { id: "african-christmas", name: "African Christmas" },
  { id: "northern-christmas", name: "Northern Christmas" },
  { id: "new-year", name: "New Year's" },
] as const;

export type BuiltInThemeId = (typeof THEMES)[number]["id"];
export type ThemeId = BuiltInThemeId | FamilyThemeId;

export const DEFAULT_THEME: ThemeId = "mzizi";

/**
 * Falls back to the normal look for a theme this version doesn't have. An
 * uploaded one stays chosen, and shows the normal look while it is missing.
 */
export function knownTheme(id: unknown): ThemeId {
  if (isFamilyThemeId(id)) return id;
  return THEMES.find((theme) => theme.id === id)?.id ?? DEFAULT_THEME;
}
