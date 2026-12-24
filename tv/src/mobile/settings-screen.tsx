import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import CircleHelp from "lucide-react-native/icons/circle-question-mark";
import CircleUser from "lucide-react-native/icons/circle-user";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Info from "lucide-react-native/icons/info";
import LogOut from "lucide-react-native/icons/log-out";
import Monitor from "lucide-react-native/icons/monitor";
import Palette from "lucide-react-native/icons/palette";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import TrendingUp from "lucide-react-native/icons/trending-up";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { clockDisagrees } from "../../../lib/signage/daylight";
import { chosenPlace, fetchTowns, findPlaces, type Town } from "../apple/api";
import type { Place, Preferences } from "../apple/preferences";
import { useRefreshed } from "../apple/use-refreshed";
import { HOME_ORIGIN } from "../home";
import {
  ActionRow,
  Button,
  Card,
  ChoicePills,
  Input,
  openPage,
  PageTitle,
  ToggleRow,
  Words,
} from "./parts";
import { useColours } from "./look";
import { ThemeCards } from "./theme-cards";

/** Mzizi's standard settings page, as on the website (settings-overlay.tsx). */
const SECTIONS = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "account", label: "Account", icon: CircleUser },
  { id: "more", label: "More", icon: Info },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

const CLOCK_FORMATS = [
  { id: "12h", name: "12h" },
  { id: "24h", name: "24h" },
] as const;

const WIDGETS = [
  ["weather", "Weather"],
  ["clock", "Clock"],
  ["news", "News headlines"],
  ["messages", "Family campfire"],
] as const;

const DAY = 24 * 60 * 60_000;
const open = (path: string) => () => openPage(HOME_ORIGIN + path);

interface ChangeProps {
  preferences: Preferences;
  onChange: (changes: Partial<Preferences>) => void;
}

function DisplaySettings({ preferences, onChange }: ChangeProps) {
  return (
    <>
      <Card title="Clock format">
        <ChoicePills
          options={CLOCK_FORMATS}
          value={preferences.clockFormat}
          onChange={(clockFormat) => onChange({ clockFormat })}
        />
      </Card>
      <Card title="Widgets" description="What the Home page shows.">
        <View>
          {WIDGETS.map(([key, label]) => (
            <ToggleRow
              key={key}
              label={label}
              checked={preferences[key]}
              onChange={() => onChange({ [key]: !preferences[key] })}
            />
          ))}
        </View>
      </Card>
      <Card title="Screen">
        <ToggleRow
          label="Keep the screen on"
          checked={preferences.keepScreenOn}
          onChange={() => onChange({ keepScreenOn: !preferences.keepScreenOn })}
        />
        <Words muted>
          For a tablet that stands in the kitchen. It uses more battery.
        </Words>
      </Card>
    </>
  );
}

function aboutPlace(place: Place): string {
  if (place.source === "fallback") {
    return `Your place could not be found, so this shows ${place.name}. Choose yours below.`;
  }
  if (clockDisagrees(new Date(), place)) {
    return `This shows ${place.name}, but your clock is set for somewhere else. Choose your place below.`;
  }
  return place.source === "ip"
    ? `This shows ${place.name}, a guess from your internet connection. If you are somewhere else, choose your place below.`
    : `This shows ${place.name}.`;
}

function WeatherSettings({
  preferences,
  place,
  onChange,
}: ChangeProps & { place: Place }) {
  const towns = useRefreshed(fetchTowns, DAY).data ?? [];
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");

  const choose = (town: Town) => {
    onChange({ place: chosenPlace(town) });
    setFound([]);
    setWords("");
    setStatus(`Now showing ${town.name}.`);
  };

  const find = async () => {
    if (!words.trim()) return;
    setStatus("Looking...");
    setFound([]);
    try {
      const places = await findPlaces(words.trim());
      if (places.length === 1) return choose(places[0]);
      setFound(places);
      setStatus(
        places.length > 0
          ? "Which one is it?"
          : "No place found with that name.",
      );
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <>
      <Card title="Your place" description={aboutPlace(place)}>
        <Words>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own, and only this one knows
          yours.
        </Words>
        <View style={styles.find}>
          <Input
            value={words}
            onChangeText={setWords}
            onSubmitEditing={() => void find()}
            returnKeyType="search"
            placeholder="Type a town or city"
            accessibilityLabel="Type a town or city"
            style={styles.fill}
          />
          <Button onPress={() => void find()}>Find</Button>
        </View>
        {status !== "" && (
          <Words accessibilityLiveRegion="polite">{status}</Words>
        )}
        {found.map((town) => (
          <Button key={town.name} kind="outline" onPress={() => choose(town)}>
            {town.name}
          </Button>
        ))}
        {preferences.place && (
          <Button
            kind="outline"
            onPress={() => {
              onChange({ place: null });
              setStatus("Now following your internet connection.");
            }}
          >
            Find my place for me
          </Button>
        )}
      </Card>
      {towns.length > 0 && (
        <Card
          title="Or pick a town near you"
          description="These are the biggest towns in your country. The closest one is fine."
        >
          <ChoicePills
            options={towns.map(({ name }) => ({ id: name, name }))}
            value={preferences.place?.name}
            onChange={(name) => {
              const town = towns.find((each) => each.name === name);
              if (town) choose(town);
            }}
          />
        </Card>
      )}
    </>
  );
}

function AccountSettings({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  return (
    <Card
      title="Account"
      description="Your profile shows how you sign in. You can turn two-step sign-in on or off there, and remove passkeys. It opens in your browser, and you sign in there once."
    >
      <View>
        <ActionRow
          icon={CircleUser}
          label="Your profile"
          onPress={open("/profile")}
        />
        <ActionRow
          icon={LogOut}
          label="Sign out of this family"
          destructive
          onPress={() => {
            setFailed(false);
            onSignOut().catch(() => setFailed(true));
          }}
        />
      </View>
      {failed && (
        <Words accessibilityRole="alert">
          Couldn&apos;t sign out. Try again.
        </Words>
      )}
    </Card>
  );
}

export function SettingsScreen({
  wide,
  preferences,
  themes,
  place,
  onChange,
  onSignOut,
}: ChangeProps & {
  wide: boolean;
  /** The ones that the family uploaded. */
  themes: SavedTheme[];
  place: Place;
  onSignOut: () => Promise<void>;
}) {
  const colours = useColours();
  const [section, setSection] = useState<Section>("theme");

  const pages: Record<Section, ReactNode> = {
    theme: (
      <Card
        title="Theme"
        description="Changes how the Home page looks on this phone or tablet."
      >
        <ThemeCards
          uploaded={themes}
          chosen={preferences.theme}
          onChoose={(theme) => onChange({ theme })}
        />
        <ActionRow
          icon={Palette}
          label="Add your own theme"
          onPress={open("/themes")}
        />
      </Card>
    ),
    display: <DisplaySettings preferences={preferences} onChange={onChange} />,
    weather: (
      <WeatherSettings
        preferences={preferences}
        place={place}
        onChange={onChange}
      />
    ),
    account: <AccountSettings onSignOut={onSignOut} />,
    more: (
      <Card title="More">
        <View>
          <ActionRow icon={CircleHelp} label="Help" onPress={open("/help")} />
          <ActionRow
            icon={TrendingUp}
            label="Stocks and exchange rates"
            onPress={open("/stocks")}
          />
          <ActionRow
            icon={ShieldCheck}
            label="Privacy policy"
            onPress={open("/privacy")}
          />
        </View>
      </Card>
    ),
  };

  const sections = SECTIONS.map(({ id, label, icon: Shape }) => {
    const active = id === section;
    return (
      <Pressable
        key={id}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => setSection(id)}
        style={[styles.section, active && { backgroundColor: colours.open }]}
      >
        <Shape size={20} color={active ? colours.text : colours.muted} />
        <Words muted={!active}>{label}</Words>
      </Pressable>
    );
  });

  return (
    <View style={styles.page}>
      <View style={styles.title}>
        <PageTitle>Settings</PageTitle>
      </View>
      <View style={[styles.fill, wide && styles.columns]}>
        {wide ? (
          <View accessibilityRole="tablist" style={styles.list}>
            {sections}
          </View>
        ) : (
          <ScrollView
            horizontal
            accessibilityRole="tablist"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.strip}
            style={styles.stripBox}
          >
            {sections}
          </ScrollView>
        )}
        <ScrollView
          key={section}
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.cards}
        >
          {pages[section]}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, width: "100%", maxWidth: 960, alignSelf: "center" },
  title: { paddingHorizontal: 20, paddingVertical: 12 },
  columns: { flexDirection: "row" },
  list: { width: 220, gap: 8, paddingLeft: 20 },
  stripBox: { flexGrow: 0 },
  strip: { gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
  section: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cards: { gap: 20, paddingHorizontal: 20, paddingBottom: 32 },
  find: { flexDirection: "row", alignItems: "center", gap: 12 },
});
