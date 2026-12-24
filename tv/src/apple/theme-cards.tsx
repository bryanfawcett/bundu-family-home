import type { ReactNode } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  TVFocusGuideView,
  View,
} from "react-native";
import CircleCheck from "lucide-react-native/icons/circle-check";
import {
  familyThemeId,
  type SavedTheme,
} from "../../../lib/family-themes/theme";
import type { PaintedTheme } from "../../../lib/theme-light";
import { mzizi } from "../colors";
import { FamilyScene } from "./family-scene";
import { MotionContext } from "./motion";
import { themeFile } from "./pictures";
import { THEMES, type BuiltInThemeId, type ThemeId } from "./preferences";
import { fonts, Text } from "./text";

const PICTURE = { width: 320, height: 180 };

/** The plain look has no painting, so its card shows its panels. */
function PlainPicture() {
  return (
    <View style={styles.plain}>
      <Text style={styles.plainClock}>7:30</Text>
      <View style={styles.plainPanel} />
    </View>
  );
}

const painting = (theme: PaintedTheme) => (
  <Image
    source={themeFile(`/themes/${theme}/card.webp`)}
    style={PICTURE}
    fadeDuration={0}
  />
);

const PICTURES: Record<BuiltInThemeId, ReactNode> = {
  mzizi: <PlainPicture />,
  "african-christmas": painting("african-christmas"),
  "northern-christmas": painting("northern-christmas"),
  "new-year": painting("new-year"),
};

/** Every look this TV can have, as pictures to choose from. */
export function ThemeCards({
  uploaded,
  chosen,
  onChoose,
}: {
  uploaded: SavedTheme[];
  chosen: ThemeId;
  onChoose: (theme: ThemeId) => void;
}) {
  const cards: { id: ThemeId; name: string; picture: ReactNode }[] = [
    ...THEMES.map(({ id, name }) => ({ id, name, picture: PICTURES[id] })),
    ...uploaded.map((saved) => ({
      id: familyThemeId(saved.id),
      name: saved.theme.name,
      picture: <FamilyScene saved={saved} size={PICTURE.width / 1920} />,
    })),
  ];
  return (
    <MotionContext value={false}>
      <TVFocusGuideView autoFocus style={styles.cards}>
        {cards.map(({ id, name, picture }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: id === chosen }}
            onPress={() => onChoose(id)}
            style={({ focused }) => [styles.card, focused && styles.focused]}
          >
            <View style={styles.picture}>{picture}</View>
            <View style={styles.caption}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              {id === chosen && <CircleCheck size={34} color={mzizi.primary} />}
            </View>
          </Pressable>
        ))}
      </TVFocusGuideView>
    </MotionContext>
  );
}

const styles = StyleSheet.create({
  // Room for the focus ring, so the pictures line up with the card's title.
  cards: { flexDirection: "row", flexWrap: "wrap", margin: -12, gap: 12 },
  card: {
    padding: 6,
    borderRadius: 26,
    borderWidth: 6,
    borderColor: "transparent",
  },
  focused: { borderColor: mzizi.ring },
  picture: { ...PICTURE, borderRadius: 16, overflow: "hidden" },
  caption: {
    width: PICTURE.width,
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  name: { flex: 1, color: mzizi.text, fontSize: 30, fontFamily: fonts.medium },
  plain: {
    ...PICTURE,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#0f172a", // slate-900, as the display
  },
  plainClock: { color: mzizi.text, fontSize: 44, fontFamily: fonts.light },
  plainPanel: {
    width: 90,
    borderRadius: 10,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
});
