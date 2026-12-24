import { StyleSheet, Text, View } from "react-native";
import { colors } from "../colors";
import type { Headline, Weather } from "./api";
import { CampfirePanel } from "./campfire-panel";
import { dateText, timeText } from "./clock";
import type { FamilyRoom } from "./family";
import { NewsPanel } from "./news-panel";
import type { Place, Preferences } from "./preferences";
import type { ThemeLook } from "./theme-look";
import { Button } from "./ui";
import { useIdle } from "./use-remote";
import { useNow } from "./use-now";
import { WeatherPanel } from "./weather-panel";

const HIDE_BUTTON_MS = 3000;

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
  onOpenSettings: () => void;
}) {
  const now = useNow();
  const [idle] = useIdle(HIDE_BUTTON_MS);
  const { panel, accent, muted, note } = look;
  // The fire is in the middle, unless it would hide a painting or the news.
  const fireInMiddle = !look.scene && !preferences.news;
  const campfire = data.room && (
    <CampfirePanel
      room={data.room}
      clockFormat={preferences.clockFormat}
      panel={panel}
      accent={accent}
      short={!fireInMiddle}
    />
  );

  return (
    <View style={styles.screen}>
      {look.scene}
      {!preferences.news && look.picture}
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
                    {now.getHours() < 12 ? "AM" : "PM"}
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
          {!fireInMiddle && campfire && (
            <View style={styles.underClock}>{campfire}</View>
          )}
        </View>
        <View style={styles.middle}>
          {preferences.news && (
            <NewsPanel headlines={data.headlines} panel={panel} />
          )}
          {fireInMiddle && campfire}
        </View>
        {preferences.weather && (
          <WeatherPanel
            name={data.place.name}
            weather={data.weather}
            failed={data.weatherFailed}
            panel={panel}
          />
        )}
      </View>
      {/* It keeps the highlight while hidden, so a press always opens it. */}
      <View style={[styles.button, idle && styles.hidden]}>
        <Button first chosen onPress={onOpenSettings}>
          Press for settings
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0f172a" /* slate-900, as the site */ },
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
  underClock: { flex: 1, marginTop: 28 },
  middle: { flex: 1, height: 800 },
  time: { flexDirection: "row", alignItems: "baseline", gap: 14 },
  hours: {
    color: colors.text,
    fontSize: 160,
    fontWeight: "200",
    fontVariant: ["tabular-nums"],
  },
  half: { fontSize: 48, fontWeight: "500" },
  date: { fontSize: 50, fontWeight: "500" },
  note: {
    fontSize: 38,
    fontWeight: "600",
    marginTop: 8,
  },
  button: { position: "absolute", bottom: 60, alignSelf: "center" },
  hidden: { opacity: 0 },
});
