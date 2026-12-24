import type { ReactNode } from "react";
import { View } from "react-native";
import {
  familyThemeId,
  isFamilyThemeId,
  type SavedTheme,
} from "../../../lib/family-themes/theme";
import type { Light } from "../../../lib/signage/daylight";
import { colors } from "../colors";
import { CHRISTMAS, countdownText } from "./clock";
import { FallsScene } from "./falls-scene";
import { FamilyScene } from "./family-scene";
import { NewYearCountdown } from "./new-year-countdown";
import type { BuiltInThemeId, ThemeId } from "./preferences";
import { PlainBackdrop } from "./plain-backdrop";
import { Baobab, SavannaScene } from "./savanna-scene";
import { SnowScene } from "./snow-scene";

/** What a theme changes. Its site version is components/themes. */
export interface ThemeLook {
  /** Behind the widgets and clock. */
  panel: string;
  accent: string;
  /** The date and other quiet words. */
  muted: string;
  /** Behind everything. */
  scene: ReactNode;
  /** The scene is a painting, so nothing should cover its middle. */
  painted: boolean;
  /** One line under the date. */
  note?: (now: Date) => string;
  /** Stands in the middle, or makes room there for the family's campfire. */
  picture?: (byFire: boolean) => ReactNode;
}

/** The three painted themes share these Mzizi colours (their theme.css). */
const ACCENT = "#ffd740"; // --color-display-accent
const EVENING = {
  panel: "rgba(26, 0, 51, 0.88)", // --color-display-panel
  muted: "#dfc8f2", // --color-display-muted
};
const PAINTED: Record<Light, typeof EVENING> = {
  dawn: { panel: "rgba(13, 20, 66, 0.88)", muted: "#c5cae9" },
  day: { panel: "rgba(0, 31, 63, 0.88)", muted: "#b3e5fc" },
  dusk: EVENING,
  night: EVENING,
};

const PLAIN: ThemeLook = {
  panel: "rgba(0, 0, 0, 0.5)",
  accent: colors.focus,
  muted: colors.muted,
  scene: <PlainBackdrop />,
  painted: false,
};

const PAINTINGS: Record<
  Exclude<BuiltInThemeId, "mzizi">,
  Pick<ThemeLook, "scene" | "note" | "picture">
> = {
  "african-christmas": {
    scene: <SavannaScene />,
    note: (now) => countdownText(CHRISTMAS, now),
    picture: (byFire) => (
      <View
        style={{
          position: "absolute",
          left: byFire ? 780 : 615,
          top: byFire ? 685 : 312,
        }}
      >
        <Baobab width={byFire ? 440 : 690} />
      </View>
    ),
  },
  "northern-christmas": {
    scene: <SnowScene />,
    note: (now) => countdownText(CHRISTMAS, now),
  },
  "new-year": {
    scene: <FallsScene />,
    // By the fire it goes under the clock.
    picture: (byFire) => (
      <View
        style={{
          position: "absolute",
          left: byFire ? 80 : 620,
          top: byFire ? 440 : 60,
          width: byFire ? 500 : 760,
        }}
      >
        <NewYearCountdown accent={ACCENT} small={byFire} />
      </View>
    ),
  },
};

/** An uploaded theme shows the plain look until the TV has it. */
export function themeLook(
  theme: ThemeId,
  themes: SavedTheme[],
  light: Light,
): ThemeLook {
  if (theme === "mzizi") return PLAIN;
  if (!isFamilyThemeId(theme)) {
    return {
      ...PAINTED[light],
      accent: ACCENT,
      painted: true,
      ...PAINTINGS[theme],
    };
  }
  const saved = themes.find(({ id }) => familyThemeId(id) === theme);
  if (!saved) return PLAIN;
  const { colours, countdown } = saved.theme;
  return {
    panel: `${colours.night}e0`,
    accent: colours.highlight,
    muted: colours.text,
    scene: <FamilyScene saved={saved} />,
    painted: true,
    note: countdown && ((now) => countdownText(countdown, now)),
  };
}
