import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../colors";
import type { Headline } from "./api";
import { fonts, Text } from "./text";

const REGIONS = [
  { id: "ZW", name: "Zimbabwe" },
  { id: "US", name: "USA" },
  { id: "SG", name: "Singapore" },
] as const;
const TURN_MS = 15_000;
const SHOWN = 5;

/** Headlines from one region at a time. */
export function NewsPanel({
  headlines,
  panel,
}: {
  headlines: Headline[];
  /** The theme's panel colour. */
  panel: string;
}) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTurn((n) => n + 1), TURN_MS);
    return () => clearInterval(timer);
  }, []);
  const region = REGIONS[turn % REGIONS.length];
  const shown = headlines
    .filter((headline) => headline.region === region.id)
    .slice(0, SHOWN);

  return (
    <View style={[styles.panel, { backgroundColor: panel }]}>
      <Text style={styles.heading}>News, {region.name}</Text>
      {shown.length === 0 && <Text style={styles.title}>No headlines</Text>}
      {/* A headline that doesn't fit whole wraps out of sight. */}
      <View style={styles.list}>
        {shown.map((headline) => (
          <View key={headline.title} style={styles.item}>
            <Text style={styles.title} numberOfLines={2}>
              {headline.title}
            </Text>
            <Text style={styles.source}>{headline.source}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, padding: 32, borderRadius: 24 },
  heading: { color: colors.muted, fontSize: 28, fontFamily: fonts.semibold },
  list: { flex: 1, flexWrap: "wrap", overflow: "hidden" },
  item: { width: "100%", paddingTop: 22 },
  title: { color: colors.text, fontSize: 30, fontFamily: fonts.semibold },
  source: { color: colors.muted, fontSize: 24, marginTop: 4 },
});
