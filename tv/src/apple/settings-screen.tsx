import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import CircleUser from "lucide-react-native/icons/circle-user";
import Key from "lucide-react-native/icons/key";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Info from "lucide-react-native/icons/info";
import LogOut from "lucide-react-native/icons/log-out";
import Monitor from "lucide-react-native/icons/monitor";
import Palette from "lucide-react-native/icons/palette";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { clockDisagrees } from "../../../lib/signage/daylight";
import { mzizi } from "../colors";
import { chosenPlace, fetchTowns, findPlaces, type Town } from "./api";
import type { Place, Preferences } from "./preferences";
import {
  ActionRow,
  ChoicePills,
  PillButton,
  SettingsCard,
  SettingsPage,
  SettingsRows,
  ToggleRow,
} from "./settings-parts";
import { ThemeCards } from "./theme-cards";
import { useRefreshed } from "./use-refreshed";
import { useBack } from "./use-remote";
import { fonts, Text } from "./text";

const SECTIONS = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "account", label: "Account", icon: CircleUser },
  { id: "more", label: "More", icon: Info },
] as const;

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

const SCREEN = [
  ["screenSaver", "Screen saver"],
  ["keepScreenOn", "Keep the screen on"],
] as const;

interface ChangeProps {
  preferences: Preferences;
  onChange: (changes: Partial<Preferences>) => void;
}

function DisplaySettings({ preferences, onChange }: ChangeProps) {
  const toggles = (rows: typeof WIDGETS | typeof SCREEN) => (
    <SettingsRows>
      {rows.map(([key, label]) => (
        <ToggleRow
          key={key}
          label={label}
          checked={preferences[key]}
          onChange={() => onChange({ [key]: !preferences[key] })}
        />
      ))}
    </SettingsRows>
  );
  return (
    <>
      <SettingsCard title="Clock format">
        <ChoicePills
          options={CLOCK_FORMATS}
          value={preferences.clockFormat}
          onChange={(clockFormat) => onChange({ clockFormat })}
        />
      </SettingsCard>
      <SettingsCard title="Widgets">{toggles(WIDGETS)}</SettingsCard>
      <SettingsCard title="Screen">{toggles(SCREEN)}</SettingsCard>
    </>
  );
}

const DAY = 24 * 60 * 60_000;

/** What the site says about a device's place, for a TV. */
function aboutPlace(place: Place): string {
  if (place.source === "fallback") {
    return `This TV's place could not be found, so this shows ${place.name}. Choose yours below.`;
  }
  if (clockDisagrees(new Date(), place)) {
    return `This shows ${place.name}, but this TV's clock is set for somewhere else. Choose your place below.`;
  }
  return place.source === "ip"
    ? `This shows ${place.name}, a guess from your internet connection. If you live somewhere else, choose your place below.`
    : `This shows ${place.name}.`;
}

/** Where this TV is, for the weather and for the light in the themes. */
function WeatherSettings({
  preferences,
  place,
  onChange,
}: ChangeProps & { place: Place }) {
  const towns = useRefreshed(fetchTowns, DAY).data ?? [];
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Town[]>([]);
  const [status, setStatus] = useState("");
  const [focused, setFocused] = useState(false);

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
      <SettingsCard title="Your place" description={aboutPlace(place)}>
        <Text style={styles.text}>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own.
        </Text>
        <View style={styles.place}>
          <TextInput
            value={words}
            onChangeText={setWords}
            onSubmitEditing={find}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Type a suburb, town or city"
            placeholderTextColor={mzizi.muted}
            accessibilityLabel="Type a suburb, town or city"
            maxLength={80}
            style={[styles.input, focused && styles.inputFocused]}
          />
          <PillButton primary onPress={() => void find()}>
            Find
          </PillButton>
        </View>
        {status !== "" && <Text style={styles.text}>{status}</Text>}
        {found.map((town) => (
          <View key={town.name} style={styles.found}>
            <PillButton onPress={() => choose(town)}>{town.name}</PillButton>
          </View>
        ))}
        {preferences.place && (
          <View style={styles.found}>
            <PillButton
              onPress={() => {
                onChange({ place: null });
                setStatus("Now following your internet connection.");
              }}
            >
              Find my place for me
            </PillButton>
          </View>
        )}
      </SettingsCard>
      {towns.length > 0 && (
        <SettingsCard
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
        </SettingsCard>
      )}
    </>
  );
}

function AccountSettings({
  onSignOut,
  onAskAgain,
}: Pick<SettingsProps, "onSignOut" | "onAskAgain">) {
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(false);
  return (
    <SettingsCard
      title="Account"
      // The whole room shares the account signed in on a TV.
      description="To change how you sign in, open home.bundu.family/profile on a phone or computer."
    >
      <SettingsRows>
        {onAskAgain && !asked && (
          <ActionRow
            icon={Key}
            label="Ask to come back into the locked chat"
            onPress={() =>
              void onAskAgain().then(
                () => setAsked(true),
                () => {},
              )
            }
          />
        )}
        <ActionRow
          icon={LogOut}
          label="Sign out of this family"
          onPress={() => {
            setFailed(false);
            onSignOut().catch(() => setFailed(true));
          }}
        />
      </SettingsRows>
      {asked && (
        <Text style={styles.text}>
          This TV has asked. Its code shows at the campfire.
        </Text>
      )}
      {failed && <Text style={styles.text}>Couldn't sign out. Try again.</Text>}
    </SettingsCard>
  );
}

interface SettingsProps extends ChangeProps {
  /** The ones that the family uploaded. */
  themes: SavedTheme[];
  place: Place;
  onClose: () => void;
  onSignOut: () => Promise<void>;
  /** Only for a TV that a parent took out of the locked chat. */
  onAskAgain?: () => Promise<void>;
}

export function SettingsScreen({
  preferences,
  themes,
  place,
  onChange,
  onClose,
  onSignOut,
  onAskAgain,
}: SettingsProps) {
  const [section, setSection] =
    useState<(typeof SECTIONS)[number]["id"]>("theme");
  useBack(onClose);

  return (
    <SettingsPage
      sections={SECTIONS}
      active={section}
      onSectionChange={setSection}
      onClose={onClose}
    >
      {section === "theme" && (
        <SettingsCard
          title="Theme"
          description="Changes how the family home looks on this TV. To add your own, open home.bundu.family/themes on a phone or computer."
        >
          <ThemeCards
            uploaded={themes}
            chosen={preferences.theme}
            onChoose={(theme) => onChange({ theme })}
          />
        </SettingsCard>
      )}
      {section === "display" && (
        <DisplaySettings preferences={preferences} onChange={onChange} />
      )}
      {section === "weather" && (
        <WeatherSettings
          preferences={preferences}
          place={place}
          onChange={onChange}
        />
      )}
      {section === "account" && (
        <AccountSettings onSignOut={onSignOut} onAskAgain={onAskAgain} />
      )}
      {section === "more" && (
        <SettingsCard
          title="More"
          description="Help is at home.bundu.family/help and the privacy policy is at home.bundu.family/privacy. Open them on a phone or computer."
        />
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  text: { color: mzizi.text, fontSize: 30, lineHeight: 45 },
  place: { flexDirection: "row", alignItems: "center", gap: 16 },
  input: {
    flex: 1,
    height: 88,
    paddingHorizontal: 28,
    borderRadius: 22,
    borderWidth: 6,
    borderColor: mzizi.controlBorder,
    backgroundColor: mzizi.background,
    color: mzizi.text,
    fontFamily: fonts.regular,
    fontSize: 32,
  },
  found: { flexDirection: "row" },
  inputFocused: { borderColor: mzizi.ring },
});
