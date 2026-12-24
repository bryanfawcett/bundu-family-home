import {
  findMovement,
  type FamilyTheme,
  type Layer,
  type Movement,
  type Step,
} from "./theme";

/** Pixels of the painting, as part of the scene's width. */
const across = (pixels: number) => `calc(var(--w) * ${pixels / 19.2})`;

function keyframe({ at, x = 0, y = 0, turn, lean, scale, show }: Step) {
  const transform = [
    `translate(${across(x)}, ${across(y)})`,
    `rotate(${turn ?? 0}deg)`,
    `skewX(${lean ?? 0}deg)`,
    `scale(${scale ?? 1})`,
  ].join(" ");
  const opacity = show === undefined ? "" : `opacity: ${show};`;
  return `${at}% { transform: ${transform}; ${opacity} }`;
}

export interface MovementCss {
  css: string;
  /** What to put in a layer's style. Undefined for a layer that stays still. */
  animation: (layer: Layer) => { name: string; movement: Movement } | undefined;
}

/**
 * Turns the movements a theme uses into keyframes. Every value in them is a
 * number that read-zip.ts checked, and the names are made here.
 */
export function movementCss(theme: FamilyTheme): MovementCss {
  const used = [...new Set(theme.layers.flatMap(({ move }) => move ?? []))];
  const find = (move: string) => findMovement(theme.movements, move);
  return {
    css: used
      .map((move, i) => {
        const steps = find(move)?.steps ?? [];
        return `@keyframes family-${i} { ${steps.map(keyframe).join(" ")} }`;
      })
      .join("\n"),
    animation: ({ move }) => {
      const movement = move && find(move);
      return movement
        ? { name: `family-${used.indexOf(move)}`, movement }
        : undefined;
    },
  };
}
