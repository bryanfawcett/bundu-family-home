import { useState, type ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TVFocusGuideView,
  View,
} from "react-native";
import { colors } from "../colors";
import { findPlace } from "./api";
import { THEMES, type Place, type Preferences } from "./preferences";
import { Button } from "./ui";
import { useBack } from "./use-remote";

const SWITCHES = [
  ["weather", "Weather"],
  ["clock", "Clock"],
  ["news", "News headlines"],
  ["messages", "Family campfire"],
  ["screenSaver", "Screen saver"],
  ["keepScreenOn", "Keep the screen on"],
] as const;

/** Catches the remote anywhere on the line, or Down from Close skips it. */
function ChoiceRow({ children }: { children: ReactNode }) {
  return (
    <TVFocusGuideView autoFocus style={styles.row}>
      {children}
    </TVFocusGuideView>
  );
}

function PlaceInput({
  place,
  onChange,
}: {
  place: Place;
  onChange: (place: Place | null) => void;
}) {
  const [text, setText] = useState(place.name);
  const [status, setStatus] = useState("");
  const [focused, setFocused] = useState(false);

  const find = async () => {
    setStatus("");
    if (!text.trim()) {
      onChange(null);
      return;
    }
    try {
      const found = await findPlace(text.trim());
      if (found) onChange(found);
      else setStatus("No place found with that name.");
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <View style={styles.group}>
      <Text style={styles.label}>
        Weather location. Leave it empty to follow this TV.
      </Text>
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={find}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="City name"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Weather location"
        style={[styles.input, focused && styles.inputFocused]}
      />
      {status !== "" && <Text style={styles.label}>{status}</Text>}
    </View>
  );
}

export function SettingsScreen({
  preferences,
  place,
  onChange,
  onClose,
  onSignOut,
}: {
  preferences: Preferences;
  place: Place;
  onChange: (changes: Partial<Preferences>) => void;
  onClose: () => void;
  onSignOut: () => Promise<void>;
}) {
  const [signOutFailed, setSignOutFailed] = useState(false);
  useBack(onClose);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Button first onPress={onClose}>
            Close
          </Button>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Theme</Text>
          <ChoiceRow>
            {THEMES.map(({ id, name }) => (
              <Button
                key={id}
                chosen={preferences.theme === id}
                onPress={() => onChange({ theme: id })}
              >
                {name}
              </Button>
            ))}
          </ChoiceRow>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Clock format</Text>
          <ChoiceRow>
            {(["12h", "24h"] as const).map((format) => (
              <Button
                key={format}
                chosen={preferences.clockFormat === format}
                onPress={() => onChange({ clockFormat: format })}
              >
                {format}
              </Button>
            ))}
          </ChoiceRow>
        </View>

        <View style={styles.group}>
          {SWITCHES.map(([key, name]) => (
            <Button
              key={key}
              value={preferences[key] ? "On" : "Off"}
              onPress={() => onChange({ [key]: !preferences[key] })}
            >
              {name}
            </Button>
          ))}
        </View>

        <PlaceInput
          key={place.name}
          place={place}
          onChange={(next) => onChange({ place: next })}
        />

        <View style={styles.group}>
          <Text style={styles.label}>
            Help and the privacy policy are at home.bundu.family on your phone.
          </Text>
          <Button
            onPress={() => {
              setSignOutFailed(false);
              onSignOut().catch(() => setSignOutFailed(true));
            }}
          >
            Sign out of this family
          </Button>
          {signOutFailed && (
            <Text style={styles.label}>Couldn't sign out. Try again.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.dark },
  content: {
    width: 1000,
    alignSelf: "center",
    paddingVertical: 60,
    // Room for a highlighted button to grow.
    paddingHorizontal: 40,
    gap: 44,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: colors.text, fontSize: 56, fontWeight: "600" },
  group: { gap: 20 },
  row: { flexDirection: "row", gap: 24 },
  label: { color: colors.muted, fontSize: 28 },
  input: {
    height: 80,
    paddingHorizontal: 34,
    borderRadius: 16,
    borderWidth: 6,
    borderColor: "transparent",
    backgroundColor: colors.control,
    color: colors.text,
    fontSize: 30,
  },
  inputFocused: { borderColor: colors.focus },
});
