"use client";

import type { ComponentType } from "react";
import type { ThemeId } from "@/lib/themes";
import { ChristmasCountdown } from "./african-christmas/countdown";
import {
  ChristmasQuests,
  ChristmasTree,
} from "./african-christmas/christmas-tree";
import { SavannaScene } from "./african-christmas/savanna-scene";
import {
  NewYearCountdown,
  NewYearCountdownOnPhone,
} from "./new-year/countdown";
import { FallsScene } from "./new-year/falls-scene";

interface ThemeParts {
  /** Fills the screen behind the widgets. */
  Backdrop: ComponentType;
  /** One line under the date. */
  DateNote?: ComponentType;
  /** Fills the space under the clock. */
  UnderClock?: ComponentType;
  /**
   * A picture for every screen but an upright phone: in the middle when news
   * is off, or else under the weather.
   */
  Picture?: ComponentType;
  /**
   * Puts the family's campfire under the clock, where a strip along the bottom
   * would hide the scene. `UnderClock` is then for upright phones only.
   */
  fireUnderClock?: boolean;
}

function PlainBackdrop() {
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900" />
  );
}

export const THEME_PARTS: Record<ThemeId, ThemeParts> = {
  mzizi: { Backdrop: PlainBackdrop },
  "african-christmas": {
    Backdrop: SavannaScene,
    DateNote: ChristmasCountdown,
    UnderClock: ChristmasQuests,
    Picture: ChristmasTree,
  },
  "new-year": {
    Backdrop: FallsScene,
    UnderClock: NewYearCountdownOnPhone,
    Picture: NewYearCountdown,
    fireUnderClock: true,
  },
};
