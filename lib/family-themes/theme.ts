/**
 * A theme that a family made and uploaded as a zip: theme.json and its
 * pictures. It is only ever data. Pictures, colours and movement are described
 * with names and numbers, so a theme can't run anything, load anything from
 * another site, or reach settings, sign-in or messages.
 *
 * The guide at /help/themes explains the same format to families. Change them
 * together.
 */

import type { Light } from "../signage/daylight";

/** Positions and sizes are pixels of a painting this big. */
export const PAINTING = { width: 1920, height: 1080 };

export const LIMITS = {
  themes: 12,
  zipBytes: 12 * 1024 * 1024,
  manifestBytes: 64 * 1024,
  /** A Durable Object holds up to 2 MB under one key. */
  pictureBytes: 1.5 * 1024 * 1024,
  pictures: 40,
  /** Many graphics chips refuse anything longer. */
  pictureSide: 4096,
  /** All pictures together, once opened. A TV keeps 4 bytes for each pixel. */
  pixels: 30_000_000,
  layers: 60,
  /** Every copy of every layer. */
  pieces: 200,
  /** Whole screens of moving picture that a TV can keep ready to draw. */
  movingScreens: 12,
  movements: 20,
  steps: 12,
  /** More changes of light than this each second can cause a seizure. */
  lightChangesPerSecond: 3,
} as const;

export interface Step {
  /** How far through the movement, from 0 to 100. */
  at: number;
  /** Pixels of the painting. */
  x?: number;
  y?: number;
  /** Degrees. */
  turn?: number;
  lean?: number;
  /** 1 is the size it was placed at. */
  scale?: number;
  /** 0 is invisible and 1 is solid. */
  show?: number;
}

export type Pivot = "top" | "middle" | "bottom";

export interface Movement {
  seconds: number;
  /** Plays forwards, then backwards. */
  back?: boolean;
  /** Keeps one speed, instead of easing in and out of each step. */
  steady?: boolean;
  /** The point it turns, leans and grows around. */
  pivot?: Pivot;
  steps: Step[];
}

export interface Layer {
  /** Its place in the theme's list of pictures. */
  picture: number;
  at: [x: number, y: number];
  size: [width: number, height: number];
  move?: string;
  /** Instead of the movement's own time. */
  seconds?: number;
  /** Starts this many seconds into the movement. */
  offset?: number;
  /** The picture is a row of this many drawings, shown one at a time. */
  drawings?: number;
  /** Seconds for one pass through the drawings. */
  beat?: number;
  /** Scatters this many of it over an area that starts at `at`. */
  copies?: number;
  spread?: [width: number, height: number];
  /** Only in these lights. Without it, always. */
  when?: Light[];
}

export interface Countdown {
  month: number;
  day: number;
  /** "Christmas", as in "3 sleeps to Christmas". */
  to: string;
  /** What to say on the day. */
  greeting: string;
}

export interface FamilyTheme {
  name: string;
  colours: {
    night: string;
    sky: string[];
    text: string;
    highlight: string;
  };
  layers: Layer[];
  movements: Record<string, Movement>;
  countdown?: Countdown;
}

/** A theme as the family's devices receive it. */
export interface SavedTheme {
  id: string;
  /** New each time the theme is uploaded, and part of its pictures' address. */
  version: string;
  theme: FamilyTheme;
}

/** Ready-made movements. A theme can add its own beside them. */
export const MOVEMENTS: Record<string, Movement> = {
  sway: {
    seconds: 7,
    back: true,
    pivot: "bottom",
    steps: [
      { at: 0, lean: -0.9 },
      { at: 100, lean: 0.9 },
    ],
  },
  swing: {
    seconds: 4,
    back: true,
    pivot: "top",
    steps: [
      { at: 0, turn: -5 },
      { at: 100, turn: 5 },
    ],
  },
  bob: {
    seconds: 3,
    back: true,
    steps: [{ at: 0 }, { at: 100, y: -14 }],
  },
  bounce: {
    seconds: 1.4,
    pivot: "bottom",
    steps: [{ at: 0 }, { at: 45, y: -10, turn: 2 }, { at: 100 }],
  },
  breathe: {
    seconds: 5,
    back: true,
    steps: [{ at: 0 }, { at: 100, scale: 1.05 }],
  },
  spin: {
    seconds: 40,
    steady: true,
    steps: [{ at: 0 }, { at: 100, turn: 360 }],
  },
  twinkle: {
    seconds: 5,
    back: true,
    steps: [
      { at: 0, show: 0.15 },
      { at: 100, show: 1 },
    ],
  },
  flicker: {
    seconds: 3,
    steps: [
      { at: 0, show: 0.8 },
      { at: 22, show: 1 },
      { at: 41, show: 0.72 },
      { at: 63, show: 0.95 },
      { at: 80, show: 0.7 },
      { at: 100, show: 0.8 },
    ],
  },
  drift: {
    seconds: 120,
    back: true,
    steady: true,
    steps: [
      { at: 0, x: -120 },
      { at: 100, x: 120 },
    ],
  },
  cross: {
    seconds: 60,
    steady: true,
    steps: [
      { at: 0, x: -2200 },
      { at: 100, x: 2200 },
    ],
  },
  fall: {
    seconds: 14,
    steady: true,
    steps: [
      { at: 0, show: 0 },
      { at: 8, x: 12, y: 90, turn: 20, show: 1 },
      { at: 50, x: -30, y: 540, turn: 140 },
      { at: 92, x: 25, y: 990, turn: 250, show: 1 },
      { at: 100, x: 30, y: 1080, turn: 270, show: 0 },
    ],
  },
  rise: {
    seconds: 9,
    steady: true,
    steps: [
      { at: 0, show: 0 },
      { at: 15, x: 10, y: -50, show: 1 },
      { at: 60, x: -15, y: -200, show: 0.8 },
      { at: 100, x: 25, y: -330, show: 0 },
    ],
  },
};

/** Only a theme's own names count, never what every object has built in. */
export function findMovement(
  own: FamilyTheme["movements"],
  name: string,
): Movement | undefined {
  if (Object.hasOwn(MOVEMENTS, name)) return MOVEMENTS[name];
  return Object.hasOwn(own, name) ? own[name] : undefined;
}

const PREFIX = "family:";
export type FamilyThemeId = `${typeof PREFIX}${string}`;

/** How a device remembers that it shows one of the family's own themes. */
export const familyThemeId = (id: string): FamilyThemeId => `${PREFIX}${id}`;

export function isFamilyThemeId(id: unknown): id is FamilyThemeId {
  return typeof id === "string" && id.startsWith(PREFIX);
}

export const pictureUrl = (version: string, picture: number) =>
  `/api/themes/pictures/${version}/${picture}`;
