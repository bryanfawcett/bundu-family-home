import { StyleSheet, View } from "react-native";
import { colors } from "../colors";
import type { Headline, Weather } from "./api";
import { CampfirePanel } from "./campfire-panel";
import { dateText, halfText, timeText } from "./clock";
import type { FamilyRoom } from "./family";
import { NewsPanel } from "./news-panel";
import type { SettingsSection } from "./settings-screen";
import { Navigation } from "./navigation";
import type { Place, Preferences } from "./preferences";
import type { ThemeLook } from "./theme-look";
import { useNow } from "./use-now";
import { WeatherPanel } from "./weather-panel";
import { fonts, Text } from "./text";

export interface DisplayData {
  place: Place;
  weather: Weather | null;
  weatherFailed: boolean;
  headlines: Headline[];
  /** Null until the family home has sent it, or when it is turned off. */
  room: FamilyRoom | null;
}

export function Display({
  preferences,
  look,
  data,
  onOpenSettings,
}: {
  preferences: Preferences;
  look: ThemeLook;
  data: DisplayData;
  onOpenSettings: (section: SettingsSection) => void;
}) {
  const now = useNow();
  const { panel, accent, muted, note } = look;

  return (
    <View style={styles.screen}>
      {look.scene}
      {look.picture?.(data.room !== null)}
      <View style={styles.columns}>
        <View style={styles.left}>
          {preferences.clock && (
            <>
              <View style={styles.time}>
                <Text style={styles.hours}>
                  {timeText(now, preferences.clockFormat)}
                </Text>
                {preferences.clockFormat === "12h" && (
                  <Text style={[styles.half, { color: muted }]}>
                    {halfText(now)}
                  </Text>
                )}
              </View>
              <Text style={[styles.date, { color: muted }]}>
                {dateText(now)}
              </Text>
              {note && (
                <Text style={[styles.note, { color: accent }]}>
                  {note(now)}
                </Text>
              )}
            </>
          )}
        </View>
        {/* A painting keeps the lower part of the middle to itself. */}
        <View style={[styles.middle, look.painted && styles.overPainting]}>
          {data.room && (
            <CampfirePanel
              room={data.room}
              clockFormat={preferences.clockFormat}
              panel={panel}
              accent={accent}
              short={look.painted}
            />
          )}
        </View>
        <View style={styles.right}>
          {preferences.weather && (
            <WeatherPanel
              name={data.place.name}
              weather={data.weather}
              failed={data.weatherFailed}
              panel={panel}
              short={preferences.news}
            />
          )}
          {preferences.news && (
            <NewsPanel headlines={data.headlines} panel={panel} />
          )}
        </View>
      </View>
      <Navigation onOpen={onOpenSettings} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Apple keeps this much clear, because some TVs cut off the edge.
  columns: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 40,
    paddingHorizontal: 80,
    paddingVertical: 60,
  },
  left: { width: 500, height: "100%" },
  middle: { flex: 1, height: 800 },
  overPainting: { height: 595 },
  right: { width: 420, height: "100%", gap: 28 },
  time: { flexDirection: "row", alignItems: "baseline", gap: 14 },
  hours: {
    color: colors.text,
    fontSize: 160,
    fontFamily: fonts.light,
    fontVariant: ["tabular-nums"],
  },
  half: { fontSize: 48, fontFamily: fonts.medium },
  date: { fontSize: 50, fontFamily: fonts.medium },
  note: {
    fontSize: 38,
    fontFamily: fonts.semibold,
    marginTop: 8,
  },
});
