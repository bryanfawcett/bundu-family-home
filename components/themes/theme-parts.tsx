"use client";

import type { ComponentType } from "react";
import { isFamilyThemeId } from "@/lib/family-themes/theme";
import type { BuiltInThemeId, ThemeId } from "@/lib/themes";
import { ChristmasCountdown } from "./african-christmas/countdown";
import {
  ChristmasQuests,
  ChristmasTree,
} from "./african-christmas/christmas-tree";
import { SavannaScene } from "./african-christmas/savanna-scene";
import { FamilyBackdrop, FamilyCountdown } from "./family/family-theme";
import {
  NewYearCountdown,
  NewYearCountdownOnPhone,
} from "./new-year/countdown";
import { FallsScene } from "./new-year/falls-scene";
import { SnowScene } from "./northern-christmas/snow-scene";
import { PlainBackdrop } from "./plain-backdrop";

interface ThemeParts {
  /** Fills the screen behind the widgets. */
  Backdrop: ComponentType;
  /** One line under the date. */
  DateNote?: ComponentType;
  /** Fills the space under the clock. */
  UnderClock?: ComponentType;
  /**
   * A picture for every screen but an upright phone: in the middle, below the
   * family's campfire.
   */
  Picture?: ComponentType;
  /** Puts `Picture` under the clock while the campfire has the middle. */
  pictureUnderClock?: boolean;
  /** Nothing to see behind the campfire, so it can have the full height. */
  plain?: boolean;
}

const BUILT_IN: Record<BuiltInThemeId, ThemeParts> = {
  mzizi: { Backdrop: PlainBackdrop, plain: true },
  "african-christmas": {
    Backdrop: SavannaScene,
    DateNote: ChristmasCountdown,
    UnderClock: ChristmasQuests,
    Picture: ChristmasTree,
  },
  "northern-christmas": {
    Backdrop: SnowScene,
    DateNote: ChristmasCountdown,
  },
  "new-year": {
    Backdrop: FallsScene,
    UnderClock: NewYearCountdownOnPhone,
    Picture: NewYearCountdown,
    pictureUnderClock: true,
  },
};

/** Every uploaded theme has these, and they look up which one is chosen. */
const UPLOADED: ThemeParts = {
  Backdrop: FamilyBackdrop,
  DateNote: FamilyCountdown,
};

export const themeParts = (theme: ThemeId): ThemeParts =>
  isFamilyThemeId(theme) ? UPLOADED : BUILT_IN[theme];
