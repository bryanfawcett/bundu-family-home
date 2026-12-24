import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "../colors";
import { dateText, halfText, timeText } from "./clock";
import type { DisplayData } from "./display";
import type { Preferences } from "./preferences";
import type { ThemeLook } from "./theme-look";
import { useNow } from "./use-now";
import { WeatherIcon } from "./weather-panel";
import { fonts, Text } from "./text";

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
  look,
  data,
  onWake,
}: {
  preferences: Preferences;
  look: ThemeLook;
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
      {look.scene}
      {look.picture?.(false)}
      {preferences.clock && (
        <View
          style={[
            styles.clock,
            { backgroundColor: look.panel },
            CLOCK_PLACES[now.getMinutes() % CLOCK_PLACES.length],
          ]}
        >
          <View style={styles.row}>
            <Text style={styles.time}>
              {timeText(now, preferences.clockFormat)}
            </Text>
            {preferences.clockFormat === "12h" && (
              <Text style={[styles.half, { color: look.muted }]}>
                {halfText(now)}
              </Text>
            )}
          </View>
          <Text style={styles.line}>{dateText(now)}</Text>
          {preferences.weather && data.weather && (
            <View style={styles.weather}>
              <View style={styles.now}>
                <WeatherIcon now code={data.weather.current.code} size={54} />
                <Text style={styles.temperature}>
                  {Math.round(data.weather.current.temp)}°
                </Text>
                <Text style={styles.line}>
                  {data.weather.current.condition}
                </Text>
              </View>
              <Text
                style={[styles.place, { color: look.muted }]}
                numberOfLines={1}
              >
                {data.place.name}
              </Text>
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  clock: {
    position: "absolute",
    paddingHorizontal: 34,
    paddingVertical: 22,
    borderRadius: 24,
  },
  time: {
    color: colors.text,
    fontSize: 120,
    fontFamily: fonts.light,
    fontVariant: ["tabular-nums"],
  },
  row: { flexDirection: "row", alignItems: "baseline", gap: 14 },
  half: { fontSize: 42, fontFamily: fonts.medium },
  weather: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.15)",
  },
  now: { flexDirection: "row", alignItems: "center", gap: 16 },
  temperature: { color: colors.text, fontSize: 48 },
  place: { fontSize: 30, marginTop: 4, maxWidth: 520 },
  line: { color: colors.text, fontSize: 34 },
});
