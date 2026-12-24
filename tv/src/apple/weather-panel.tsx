import { useContext } from "react";
import { StyleSheet, View } from "react-native";
import Cloud from "lucide-react-native/icons/cloud";
import CloudDrizzle from "lucide-react-native/icons/cloud-drizzle";
import CloudFog from "lucide-react-native/icons/cloud-fog";
import CloudLightning from "lucide-react-native/icons/cloud-lightning";
import CloudMoon from "lucide-react-native/icons/cloud-moon";
import CloudRain from "lucide-react-native/icons/cloud-rain";
import CloudSnow from "lucide-react-native/icons/cloud-snow";
import CloudSun from "lucide-react-native/icons/cloud-sun";
import Moon from "lucide-react-native/icons/moon";
import Sun from "lucide-react-native/icons/sun";
import { colors } from "../colors";
import type { Weather } from "./api";
import { LightContext } from "./light";
import { fonts, Text } from "./text";

const FORECAST_DAYS = 5;
/** When the news needs some of the column. */
const FORECAST_DAYS_SHORT = 2;

/** Icon for a WMO weather code, as on the site. */
function iconFor(code: number, night: boolean) {
  if (code <= 1) return night ? Moon : Sun;
  if (code === 2) return night ? CloudMoon : CloudSun;
  if (code === 3) return Cloud;
  if (code <= 48) return CloudFog;
  if (code <= 57) return CloudDrizzle;
  if (code <= 67) return CloudRain;
  if (code <= 77) return CloudSnow;
  if (code <= 82) return CloudRain;
  if (code <= 86) return CloudSnow;
  return CloudLightning;
}

/** `now` is for the weather outside, where a clear sky at night has a moon. */
export function WeatherIcon({
  code,
  size,
  now = false,
}: {
  code: number;
  size: number;
  now?: boolean;
}) {
  const night = useContext(LightContext) === "night";
  const Shape = iconFor(code, now && night);
  return <Shape size={size} color={colors.muted} />;
}

export function WeatherPanel({
  name,
  weather,
  failed,
  panel,
  short,
}: {
  name: string;
  weather: Weather | null;
  failed: boolean;
  /** The theme's panel colour. */
  panel: string;
  /** Leaves room for the news. */
  short: boolean;
}) {
  return (
    <View style={[styles.panel, { backgroundColor: panel }]}>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      {!weather && (
        <Text style={styles.text}>
          {failed ? "Weather is not available" : "Loading weather"}
        </Text>
      )}
      {weather && (
        <>
          <View style={styles.now}>
            <WeatherIcon now code={weather.current.code} size={72} />
            <Text style={styles.temperature}>
              {Math.round(weather.current.temp)}°
            </Text>
          </View>
          <Text style={styles.text}>{weather.current.condition}</Text>
          {weather.daily
            .slice(0, short ? FORECAST_DAYS_SHORT : FORECAST_DAYS)
            .map((day) => (
              <View
                key={day.date}
                style={styles.day}
                accessible
                accessibilityLabel={`${day.day}, ${day.condition}, high ${Math.round(day.high)}, low ${Math.round(day.low)}`}
              >
                <Text style={[styles.text, styles.dayName]}>{day.day}</Text>
                <WeatherIcon code={day.code} size={36} />
                <Text style={[styles.text, styles.high]}>
                  {Math.round(day.high)}°
                </Text>
                <Text style={styles.low}>{Math.round(day.low)}°</Text>
              </View>
            ))}
          <Text style={styles.source}>weather.mukoko.com</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 36, borderRadius: 24 },
  name: { color: colors.text, fontSize: 30, fontFamily: fonts.semibold },
  now: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    marginVertical: 12,
  },
  temperature: { color: colors.text, fontSize: 80, fontFamily: fonts.light },
  text: { color: colors.text, fontSize: 28 },
  day: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 62,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.15)",
  },
  dayName: { width: 110 },
  high: { flex: 1, textAlign: "right", fontFamily: fonts.semibold },
  low: {
    width: 76,
    color: colors.muted,
    fontSize: 28,
    textAlign: "right",
  },
  source: { color: colors.muted, fontSize: 24, marginTop: 12 },
});
