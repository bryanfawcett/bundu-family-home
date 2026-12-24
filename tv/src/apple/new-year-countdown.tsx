import { useContext, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { countdownAt, newYearAt, sleepsToNewYear } from "../../../lib/new-year";
import { colors } from "../colors";
import { LightContext, NIGHT } from "./light";
import { fonts, Text } from "./text";

const GREETINGS = [
  { language: "sn", text: "Goredzva rakanaka" },
  { language: "nd", text: "Umnyaka omutsha omuhle" },
];

/** The big countdown in the sky, then the greeting from midnight. */
export function NewYearCountdown({
  accent,
  small,
}: {
  accent: string;
  small: boolean;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { kind, year } = newYearAt(now);
  const { value, label } = countdownAt(now);
  // Sparks pass behind these words, so the words carry their own night.
  const dark = NIGHT[useContext(LightContext)];
  const night = {
    textShadowColor: dark,
    textShadowRadius: 20,
    textShadowOffset: { width: 0, height: 0 },
  };
  const shade = (
    <View
      style={[
        styles.shade,
        {
          backgroundImage: `radial-gradient(closest-side, ${dark}75 70%, ${dark}00)`,
        },
      ]}
    />
  );

  if (kind === "greeting") {
    return (
      <View style={styles.words}>
        {shade}
        <Text style={[night, styles.label, { color: accent }]}>
          Happy New Year
        </Text>
        <Text style={[night, styles.value, small && styles.smallValue]}>
          {year}
        </Text>
        {GREETINGS.map(({ language, text }) => (
          <Text
            key={language}
            accessibilityLanguage={language}
            style={[night, styles.greeting]}
          >
            {text}
          </Text>
        ))}
      </View>
    );
  }
  return (
    // VoiceOver gets the sleeps, not a change each second.
    <View
      style={styles.words}
      accessible
      accessibilityLabel={`${sleepsToNewYear(now)} sleeps to ${year}`}
    >
      {shade}
      <Text
        style={[
          night,
          styles.value,
          value.length > 3 && styles.time,
          small && (value.length > 3 ? styles.smallTime : styles.smallValue),
        ]}
      >
        {value}
      </Text>
      <Text style={[night, styles.label, { color: accent }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { alignItems: "center" },
  // As on the site (.sky-scrim), wherever the words are.
  shade: {
    position: "absolute",
    top: -233,
    width: 1037,
    height: 672,
  },
  value: {
    color: colors.text,
    fontSize: 200,
    lineHeight: 210,
    fontFamily: fonts.light,
    fontVariant: ["tabular-nums"],
  },
  time: { fontSize: 160, lineHeight: 170 },
  smallValue: { fontSize: 160, lineHeight: 170 },
  smallTime: { fontSize: 104, lineHeight: 120 },
  label: { fontSize: 54, fontFamily: fonts.semibold },
  greeting: { color: colors.text, fontSize: 38, lineHeight: 50 },
});
