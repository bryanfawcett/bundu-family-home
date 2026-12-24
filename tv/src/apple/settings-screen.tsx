import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import CircleUser from "lucide-react-native/icons/circle-user";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Info from "lucide-react-native/icons/info";
import LogOut from "lucide-react-native/icons/log-out";
import Monitor from "lucide-react-native/icons/monitor";
import Palette from "lucide-react-native/icons/palette";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { mzizi } from "../colors";
import { findPlace } from "./api";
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
import { useBack } from "./use-remote";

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

function WeatherSettings({
  preferences,
  place,
  onChange,
}: ChangeProps & { place: Place }) {
  const [text, setText] = useState(preferences.place?.name ?? "");
  const [status, setStatus] = useState("");
  const [focused, setFocused] = useState(false);

  const find = async () => {
    setStatus("");
    if (!text.trim()) {
      onChange({ place: null });
      return;
    }
    try {
      const found = await findPlace(text.trim());
      if (found) onChange({ place: found });
      else setStatus("No place found with that name.");
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <SettingsCard
      title="Weather"
      description={`Now showing the weather for ${place.name}. Leave the place empty to follow this TV.`}
    >
      <Text style={styles.text}>Weather location</Text>
      <View style={styles.place}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={find}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Town or city"
          placeholderTextColor={mzizi.muted}
          accessibilityLabel="Weather location"
          style={[styles.input, focused && styles.inputFocused]}
        />
        <PillButton primary onPress={() => void find()}>
          Set
        </PillButton>
      </View>
      {status !== "" && <Text style={styles.text}>{status}</Text>}
    </SettingsCard>
  );
}

function AccountSettings({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  return (
    <SettingsCard
      title="Account"
      // The whole room shares the account signed in on a TV.
      description="To change how you sign in, open home.bundu.family/profile on a phone or computer."
    >
      <SettingsRows>
        <ActionRow
          icon={LogOut}
          label="Sign out of this family"
          onPress={() => {
            setFailed(false);
            onSignOut().catch(() => setFailed(true));
          }}
        />
      </SettingsRows>
      {failed && <Text style={styles.text}>Couldn't sign out. Try again.</Text>}
    </SettingsCard>
  );
}

export function SettingsScreen({
  preferences,
  themes,
  place,
  onChange,
  onClose,
  onSignOut,
}: ChangeProps & {
  /** The ones that the family uploaded. */
  themes: SavedTheme[];
  place: Place;
  onClose: () => void;
  onSignOut: () => Promise<void>;
}) {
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
      {section === "account" && <AccountSettings onSignOut={onSignOut} />}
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
    fontSize: 32,
  },
  inputFocused: { borderColor: mzizi.ring },
});
