import type { ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TVFocusGuideView,
  View,
} from "react-native";
import { mzizi } from "../colors";
import { fonts, Text } from "./text";
import { X, type Icon } from "../icons";

/**
 * Mzizi's standard settings page, drawn as the website draws it
 * (components/ui/mzizi-settings-page.tsx and settings-parts.tsx).
 */

const ICON = 34;

export function SettingsPage<Id extends string>({
  sections,
  active,
  onSectionChange,
  onClose,
  children,
}: {
  sections: readonly { id: Id; label: string; icon: Icon }[];
  active: Id;
  onSectionChange: (id: Id) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.screen}>
      {/* Each guide catches the remote anywhere on its side of the screen, and
          goes back to where it last was there. */}
      <TVFocusGuideView autoFocus style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Settings
        </Text>
        <PillButton icon={X} onPress={onClose}>
          Close
        </PillButton>
      </TVFocusGuideView>
      <View style={styles.columns}>
        <TVFocusGuideView autoFocus style={styles.sections}>
          {sections.map(({ id, label, icon: Shape }) => (
            <Pressable
              key={id}
              hasTVPreferredFocus={id === active}
              accessibilityRole="button"
              accessibilityState={{ selected: id === active }}
              // The remote shows each section on the way past it.
              onFocus={() => onSectionChange(id)}
              style={({ focused }) => [
                styles.row,
                id === active && styles.open,
                focused && styles.focused,
              ]}
            >
              <Shape
                size={ICON}
                color={id === active ? mzizi.text : mzizi.muted}
              />
              <Text style={[styles.label, id !== active && styles.muted]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </TVFocusGuideView>
        <TVFocusGuideView key={active} autoFocus style={styles.cards}>
          <ScrollView contentContainerStyle={styles.cardsContent}>
            {children}
          </ScrollView>
        </TVFocusGuideView>
      </View>
    </View>
  );
}

export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      {children}
    </View>
  );
}

/** Rows line their text up with the card's title, not with their own edge. */
export function SettingsRows({ children }: { children: ReactNode }) {
  return <View style={styles.rows}>{children}</View>;
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  /** What it does, in a line. */
  description?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      onPress={onChange}
      style={({ focused }) => [styles.row, focused && styles.focused]}
    >
      <View style={styles.fill}>
        <Text style={styles.label}>{label}</Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      <Text style={[styles.label, styles.muted]}>{checked ? "On" : "Off"}</Text>
      <View style={[styles.track, checked && styles.trackOn]}>
        <View style={[styles.knob, checked && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

export function ActionRow({
  icon: Shape,
  label,
  onPress,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ focused }) => [styles.row, focused && styles.focused]}
    >
      <Shape size={ICON} color={mzizi.destructive} />
      <Text style={[styles.label, { color: mzizi.destructive }]}>{label}</Text>
    </Pressable>
  );
}

export function PillButton({
  children,
  icon: Shape,
  primary,
  selected,
  onPress,
}: {
  children: string;
  icon?: Icon;
  primary?: boolean;
  selected?: boolean;
  onPress: () => void;
}) {
  const color = primary ? mzizi.onPrimary : mzizi.text;
  return (
    // The ring goes around the pill, or it would hide which one is chosen.
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ focused }) => [styles.ring, focused && styles.focused]}
    >
      <View style={[styles.pill, primary && styles.pillPrimary]}>
        {Shape && <Shape size={ICON} color={color} />}
        <Text style={[styles.label, styles.pillLabel, { color }]}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

/** One choice out of a few, as pills. */
export function ChoicePills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; name: string }[];
  /** Missing when none of them is chosen. */
  value?: T;
  onChange: (id: T) => void;
}) {
  return (
    <TVFocusGuideView autoFocus style={styles.pills}>
      {options.map(({ id, name }) => (
        <PillButton
          key={id}
          primary={id === value}
          selected={id === value}
          onPress={() => onChange(id)}
        >
          {name}
        </PillButton>
      ))}
    </TVFocusGuideView>
  );
}

const RING = 6;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 160,
    backgroundColor: mzizi.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 40,
  },
  title: { color: mzizi.text, fontSize: 60, fontFamily: fonts.pageTitle },
  columns: { flex: 1, flexDirection: "row", gap: 56 },
  sections: { width: 400, gap: 14 },
  cards: { flex: 1 },
  // Apple keeps this much clear, because some TVs cut off the edge.
  cardsContent: { gap: 34, paddingBottom: 60 },
  card: {
    gap: 28,
    padding: 36,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: mzizi.border,
    backgroundColor: mzizi.card,
  },
  cardHeader: { gap: 8 },
  cardTitle: { color: mzizi.text, fontSize: 38, fontFamily: fonts.semibold },
  description: { color: mzizi.muted, fontSize: 30, lineHeight: 45 },
  rows: { marginHorizontal: -28, gap: 12 },
  row: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    paddingHorizontal: 28 - RING,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: RING,
    borderColor: "transparent",
  },
  open: { backgroundColor: mzizi.open },
  focused: { borderColor: mzizi.ring },
  label: { color: mzizi.text, fontSize: 32, fontFamily: fonts.medium },
  muted: { color: mzizi.muted },
  fill: { flex: 1 },
  track: {
    width: 80,
    height: 48,
    justifyContent: "center",
    paddingHorizontal: 5,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: mzizi.controlBorder,
  },
  trackOn: { borderColor: mzizi.primary, backgroundColor: mzizi.primary },
  knob: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: mzizi.controlBorder,
  },
  knobOn: { alignSelf: "flex-end", backgroundColor: mzizi.onPrimary },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  ring: {
    padding: 4,
    borderRadius: 999,
    borderWidth: RING,
    borderColor: "transparent",
  },
  pill: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 34,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: mzizi.controlBorder,
  },
  pillPrimary: { borderColor: mzizi.primary, backgroundColor: mzizi.primary },
  pillLabel: { fontFamily: fonts.semibold },
});
