import type { SavedTheme } from "../../../lib/family-themes/theme";
import type { ThemeId } from "../apple/preferences";
import { Card, Page, SettingsLinkRow } from "./parts";
import { useOpenSite } from "./site-page";
import { ThemeCards } from "./theme-cards";
import { Palette } from "../icons";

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
    <Page title="Themes">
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
        <SettingsLinkRow
          icon={Palette}
          label="Add your own theme"
          onPress={() => openSite({ title: "Your themes", path: "/themes" })}
        />
      </Card>
    </Page>
  );
}
