import type { ReactNode } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import CircleCheck from "lucide-react-native/icons/circle-check";
import {
  familyThemeId,
  type SavedTheme,
} from "../../../lib/family-themes/theme";
import type { PaintedTheme } from "../../../lib/theme-light";
import { FamilyScene } from "../apple/family-scene";
import { MotionContext } from "../apple/motion";
import { themeFile } from "../apple/pictures";
import { THEMES, type ThemeId } from "../apple/preferences";
import { fonts, Text } from "../apple/text";
import { colors } from "../colors";
import { Words } from "./parts";
import { useColours } from "./look";

/** An uploaded theme draws itself in this size, so every card has it. */
const PICTURE = { width: 240, height: 135 };

const PlainPicture = () => (
  <View style={styles.plain}>
    <Text style={styles.plainClock}>7:30</Text>
    <View style={styles.plainPanel} />
  </View>
);

const Painting = ({ theme }: { theme: PaintedTheme }) => (
  <Image source={themeFile(`/themes/${theme}/card.webp`)} style={PICTURE} />
);

/** Every look this phone or tablet can have, as pictures to choose from. */
export function ThemeCards({
  uploaded,
  chosen,
  onChoose,
}: {
  uploaded: SavedTheme[];
  chosen: ThemeId;
  onChoose: (theme: ThemeId) => void;
}) {
  const colours = useColours();
  const cards: { id: ThemeId; name: string; picture: ReactNode }[] = [
    ...THEMES.map(({ id, name }) => ({
      id,
      name,
      picture: id === "mzizi" ? <PlainPicture /> : <Painting theme={id} />,
    })),
    ...uploaded.map((saved) => ({
      id: familyThemeId(saved.id),
      name: saved.theme.name,
      picture: <FamilyScene saved={saved} size={PICTURE.width / 1920} />,
    })),
  ];
  return (
    <MotionContext value={false}>
      <View style={styles.cards}>
        {cards.map(({ id, name, picture }) => {
          const selected = id === chosen;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected }}
              onPress={() => onChoose(id)}
            >
              <View
                style={[
                  styles.frame,
                  { borderColor: selected ? colours.primary : "transparent" },
                ]}
              >
                <View style={styles.picture}>{picture}</View>
              </View>
              <View style={styles.caption}>
                <Words
                  numberOfLines={1}
                  style={[styles.name, selected && styles.chosen]}
                >
                  {name}
                </Words>
                {selected && <CircleCheck size={22} color={colours.primary} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </MotionContext>
  );
}

const styles = StyleSheet.create({
  cards: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  frame: { padding: 3, borderRadius: 17, borderWidth: 3 },
  picture: { ...PICTURE, borderRadius: 11, overflow: "hidden" },
  caption: {
    width: PICTURE.width + 6,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 6,
  },
  name: { flex: 1 },
  chosen: { fontFamily: fonts.semibold },
  plain: {
    ...PICTURE,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#0f172a", // slate-900, as the display
  },
  plainClock: { color: colors.text, fontSize: 32, fontFamily: fonts.light },
  plainPanel: {
    width: 68,
    borderRadius: 8,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
});
