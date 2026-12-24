import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { countdownAt, newYearAt, sleepsToNewYear } from "../../../lib/new-year";
import { colors } from "../colors";

const GREETINGS = [
  { language: "sn", text: "Goredzva rakanaka" },
  { language: "nd", text: "Umnyaka omutsha omuhle" },
];

/** The big countdown in the sky, then the greeting from midnight. */
export function NewYearCountdown({ accent }: { accent: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { kind, year } = newYearAt(now);
  const { value, label } = countdownAt(now);

  if (kind === "greeting") {
    return (
      <View style={styles.words}>
        <Text style={[styles.label, { color: accent }]}>Happy New Year</Text>
        <Text style={styles.value}>{year}</Text>
        {GREETINGS.map(({ language, text }) => (
          <Text
            key={language}
            accessibilityLanguage={language}
            style={styles.greeting}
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
      <Text style={[styles.value, value.length > 3 && styles.time]}>
        {value}
      </Text>
      <Text style={[styles.label, { color: accent }]}>{label}</Text>
    </View>
  );
}

// Sparks pass behind these words, so the words carry their own night.
const night = {
  textShadowColor: "#1a0033", // --night in the theme
  textShadowRadius: 20,
  textShadowOffset: { width: 0, height: 0 },
};

const styles = StyleSheet.create({
  words: { alignItems: "center" },
  value: {
    ...night,
    color: colors.text,
    fontSize: 200,
    lineHeight: 210,
    fontWeight: "200",
    fontVariant: ["tabular-nums"],
  },
  time: { fontSize: 160, lineHeight: 170 },
  label: { ...night, fontSize: 54, fontWeight: "600" },
  greeting: { ...night, color: colors.text, fontSize: 38, lineHeight: 50 },
});
