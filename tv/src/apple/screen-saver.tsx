import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../colors";
import { dateText, timeText } from "./clock";
import { PANELS, type DisplayData } from "./display";
import type { Preferences } from "./preferences";
import { Baobab, SavannaScene } from "./savanna-scene";
import { useNow } from "./use-now";

/** Where the clock rests each minute, so that it never marks the screen. */
const CLOCK_PLACES = [
  { left: 80, top: 60 },
  { right: 80, top: 60 },
  { right: 80, bottom: 60 },
  { left: 80, bottom: 60 },
];

/** The scenery with nothing in front but a small, moving clock. */
export function ScreenSaver({
  preferences,
  data,
  onWake,
}: {
  preferences: Preferences;
  data: DisplayData;
  onWake: () => void;
}) {
  const now = useNow();
  return (
    // It takes the highlight, so the press that wakes the TV opens nothing.
    <Pressable
      hasTVPreferredFocus
      accessibilityLabel="Close the screen saver"
      onPress={onWake}
      style={styles.screen}
    >
      <SavannaScene />
      {/* The baobab with its lights belongs to those who chose Christmas. */}
      {preferences.theme === "african-christmas" && (
        <View style={styles.tree}>
          <Baobab width={800} />
        </View>
      )}
      {preferences.clock && (
        <View
          style={[
            styles.clock,
            CLOCK_PLACES[now.getMinutes() % CLOCK_PLACES.length],
          ]}
        >
          <Text style={styles.time}>
            {timeText(now, preferences.clockFormat)}
          </Text>
          <Text style={styles.line}>{dateText(now)}</Text>
          {preferences.weather && data.weather && (
            <Text style={styles.line}>
              {data.place.name}, {Math.round(data.weather.current.temp)}°
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  tree: { position: "absolute", left: 560, top: 320 },
  clock: {
    position: "absolute",
    paddingHorizontal: 34,
    paddingVertical: 22,
    borderRadius: 24,
    backgroundColor: PANELS["african-christmas"],
  },
  time: {
    color: colors.text,
    fontSize: 120,
    fontWeight: "200",
    fontVariant: ["tabular-nums"],
  },
  line: { color: colors.text, fontSize: 34 },
});
