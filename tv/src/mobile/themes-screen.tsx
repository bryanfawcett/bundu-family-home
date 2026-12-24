import { ScrollView, StyleSheet, View } from "react-native";
import Palette from "lucide-react-native/icons/palette";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import type { ThemeId } from "../apple/preferences";
import { ActionRow, Card, PageTitle } from "./parts";
import { useOpenSite } from "./site-page";
import { ThemeCards } from "./theme-cards";

export function ThemesScreen({
  themes,
  chosen,
  onChoose,
}: {
  /** The ones that the family uploaded. */
  themes: SavedTheme[];
  chosen: ThemeId;
  onChoose: (theme: ThemeId) => void;
}) {
  const openSite = useOpenSite();
  return (
    <View style={styles.page}>
      <View style={styles.title}>
        <PageTitle>Themes</PageTitle>
      </View>
      <ScrollView contentContainerStyle={styles.cards}>
        <Card
          title="Choose a theme"
          description="Changes how the Home page looks on this phone or tablet."
        >
          <ThemeCards uploaded={themes} chosen={chosen} onChoose={onChoose} />
        </Card>
        <Card
          title="Make your own"
          description="Add a theme from a file. Then it shows here for the whole family."
        >
          <ActionRow
            icon={Palette}
            label="Add your own theme"
            onPress={() => openSite({ title: "Your themes", path: "/themes" })}
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 960, alignSelf: "center" },
  title: { paddingHorizontal: 20, paddingVertical: 12 },
  cards: { gap: 20, paddingHorizontal: 20, paddingBottom: 32 },
});
