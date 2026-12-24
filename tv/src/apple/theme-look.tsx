import type { ReactNode } from "react";
import { View } from "react-native";
import {
  familyThemeId,
  isFamilyThemeId,
  type SavedTheme,
} from "../../../lib/family-themes/theme";
import { colors } from "../colors";
import { CHRISTMAS, countdownText } from "./clock";
import { FallsScene } from "./falls-scene";
import { FamilyScene } from "./family-scene";
import { NewYearCountdown } from "./new-year-countdown";
import type { BuiltInThemeId, ThemeId } from "./preferences";
import { Baobab, SavannaScene } from "./savanna-scene";
import { SnowScene } from "./snow-scene";

/** What a theme changes. Its site version is components/themes. */
export interface ThemeLook {
  /** Behind the widgets and clock. */
  panel: string;
  accent: string;
  /** The date and other quiet words. */
  muted: string;
  /** The painting behind everything. The plain look has none. */
  scene?: ReactNode;
  /** One line under the date. */
  note?: (now: Date) => string;
  /** Stands in the middle, unless the news is there. */
  picture?: ReactNode;
}

/** The three painted themes share these Mzizi colours (their theme.css). */
const PAINTED = {
  panel: "rgba(26, 0, 51, 0.88)", // --color-display-panel
  accent: "#ffd740", // --color-display-accent
  muted: "#dfc8f2", // --color-display-muted
};

const BUILT_IN: Record<BuiltInThemeId, ThemeLook> = {
  mzizi: {
    panel: "rgba(0, 0, 0, 0.5)",
    accent: colors.focus,
    muted: colors.muted,
  },
  "african-christmas": {
    ...PAINTED,
    scene: <SavannaScene />,
    note: (now) => countdownText(CHRISTMAS, now),
    picture: (
      <View style={{ position: "absolute", left: 615, top: 312 }}>
        <Baobab width={690} />
      </View>
    ),
  },
  "northern-christmas": {
    ...PAINTED,
    scene: <SnowScene />,
    note: (now) => countdownText(CHRISTMAS, now),
  },
  "new-year": {
    ...PAINTED,
    scene: <FallsScene />,
    picture: (
      <View style={{ position: "absolute", left: 620, top: 60, width: 760 }}>
        <NewYearCountdown accent={PAINTED.accent} />
      </View>
    ),
  },
};

/** An uploaded theme shows the plain look until the TV has it. */
export function themeLook(theme: ThemeId, themes: SavedTheme[]): ThemeLook {
  if (!isFamilyThemeId(theme)) return BUILT_IN[theme];
  const saved = themes.find(({ id }) => familyThemeId(id) === theme);
  if (!saved) return BUILT_IN.mzizi;
  const { colours, countdown } = saved.theme;
  return {
    panel: `${colours.night}e0`,
    accent: colours.highlight,
    muted: colours.text,
    scene: <FamilyScene saved={saved} />,
    note: countdown && ((now) => countdownText(countdown, now)),
  };
}
