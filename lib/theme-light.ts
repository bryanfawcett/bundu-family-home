import type { Light } from "./signage/daylight";

/**
 * Each painted theme was first painted in one light, and those pictures are in
 * its own folder. The other three lights have a folder inside it, with only the
 * pictures that change. The Apple TV app uses this file too.
 */
export type PaintedTheme =
  | "african-christmas"
  | "northern-christmas"
  | "new-year";

const people = (count: number) =>
  Array.from({ length: count }, (_, i) => `person-${i + 1}`);

const PAINTED: Record<PaintedTheme, { first: Light; repainted: Set<string> }> =
  {
    "african-christmas": {
      first: "dusk",
      repainted: new Set([
        "sky",
        "rays",
        "cloud-left",
        "cloud-right",
        "glint-a",
        "glint-b",
        "land",
        "acacia-left",
        "acacia-middle",
        "acacia-right",
        "village",
        "front",
        "baobab",
        "leaves",
        "spray",
        "elephant",
        "giraffe",
        "egret",
        "eagle",
        "zebras",
        "hippo",
        "guineafowl",
      ]),
    },
    "northern-christmas": {
      first: "night",
      repainted: new Set([
        "sky",
        "land",
        "village",
        "tree",
        "snowman",
        "front",
        ...people(8),
      ]),
    },
    "new-year": {
      first: "night",
      repainted: new Set([
        "sky",
        "falling",
        "lip",
        "moonbow",
        "fog",
        "mist",
        "ledge",
        "grass",
        ...people(10),
      ]),
    },
  };

export function themePicture(
  theme: PaintedTheme,
  light: Light,
  name: string,
): string {
  const { first, repainted } = PAINTED[theme];
  const folder =
    light === first || !repainted.has(name) ? theme : `${theme}/${light}`;
  return `/themes/${folder}/${name}.webp`;
}
