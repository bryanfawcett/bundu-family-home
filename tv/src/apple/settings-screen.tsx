import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import type { SavedTheme } from "../../../lib/family-themes/theme";
import { APP_WIDGETS } from "../../../lib/signage/widgets";
import { mzizi } from "../colors";
import { CLOCK_FORMATS, usePlaceChoice, type ChangeProps } from "../settings";
import type { Place } from "./preferences";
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
import { fonts, Text } from "./text";
import { CloudSun, Info, Key, LogOut, Monitor, Palette, User } from "../icons";

const SECTIONS = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "account", label: "Account", icon: User },
  { id: "more", label: "More", icon: Info },
] as const;

export type SettingsSection = (typeof SECTIONS)[number]["id"];

const SCREEN = [
  {
    id: "screenSaver",
    label: "Screen saver",
    description: "Starts when nobody has used the remote for a while.",
  },
  {
    id: "keepScreenOn",
    label: "Keep the screen on",
    description: "The TV doesn't go to sleep while this is open.",
  },
] as const;

function DisplaySettings({ preferences, onChange }: ChangeProps) {
  const toggles = (rows: typeof APP_WIDGETS | typeof SCREEN) => (
    <SettingsRows>
      {rows.map(({ id, label, description }) => (
        <ToggleRow
          key={id}
          label={label}
          description={description}
          checked={preferences[id]}
          onChange={() => onChange({ [id]: !preferences[id] })}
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
      <SettingsCard title="Widgets">{toggles(APP_WIDGETS)}</SettingsCard>
      <SettingsCard title="Screen">{toggles(SCREEN)}</SettingsCard>
    </>
  );
}

/** Where this TV is, for the weather and for the light in the themes. */
function WeatherSettings({
  preferences,
  place,
  onChange,
}: ChangeProps & { place: Place }) {
  const { towns, ownPlaces, words, setWords, found, status, ...finder } =
    usePlaceChoice(place, onChange, true);
  const [focused, setFocused] = useState(false);

  return (
    <>
      <SettingsCard title="Your place" description={finder.about}>
        <Text style={styles.text}>
          The weather is for this place, and the themes follow its sunrise and
          sunset. Each TV, phone and tablet has its own.
        </Text>
        <View style={styles.place}>
          <TextInput
            value={words}
            onChangeText={setWords}
            onSubmitEditing={finder.find}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Type a suburb, town or city"
            placeholderTextColor={mzizi.muted}
            accessibilityLabel="Type a suburb, town or city"
            maxLength={80}
            style={[styles.input, focused && styles.inputFocused]}
          />
          <PillButton primary onPress={finder.find}>
            Find
          </PillButton>
        </View>
        {status !== "" && <Text style={styles.text}>{status}</Text>}
        {found.map((town) => (
          <View key={town.name} style={styles.found}>
            <PillButton onPress={() => finder.choose(town)}>
              {town.name}
            </PillButton>
          </View>
        ))}
        {ownPlaces.length > 0 && (
          <View style={styles.own}>
            {ownPlaces.map(({ name, choose }) => (
              <PillButton key={name} onPress={choose}>
                {name}
              </PillButton>
            ))}
          </View>
        )}
        {preferences.place && (
          <View style={styles.found}>
            <PillButton onPress={finder.follow}>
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
              if (town) finder.choose(town);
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
      description="To change how you sign in or to delete your account, open home.bundu.family/settings on a phone or computer."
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
  /** The section it opens on. */
  first: SettingsSection;
  onClose: () => void;
  onSignOut: () => Promise<void>;
  /** Only for a TV that a parent took out of the locked chat. */
  onAskAgain?: () => Promise<void>;
}

export function SettingsScreen({
  preferences,
  themes,
  place,
  first,
  onChange,
  onClose,
  onSignOut,
  onAskAgain,
}: SettingsProps) {
  const [section, setSection] = useState(first);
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
  own: { flexDirection: "row", gap: 16, marginTop: 8 },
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
