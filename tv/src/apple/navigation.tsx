import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TVFocusGuideView, View } from "react-native";
import { colors } from "../colors";
import {
  BookOpen,
  CloudSun,
  House,
  Monitor,
  Palette,
  PanelLeft,
  Settings,
  User,
  type Icon,
} from "../icons";
import type { SettingsSection } from "./settings-screen";
import { fonts, Text } from "./text";
import { SAME_PRESS_MS, useBack, useIdle, useRight } from "./use-remote";

const HIDE_MS = 10_000;
const ICON = 40;

interface Item {
  label: string;
  icon: Icon;
  /** Missing on Home, which is what shows already. */
  section?: SettingsSection;
}

const HOME: Item = { label: "Home", icon: House };
const THEMES: Item = { label: "Themes", icon: Palette, section: "theme" };
const PROFILE: Item = { label: "Profile", icon: User, section: "account" };

const BAR: Item[] = [
  HOME,
  THEMES,
  { label: "Settings", icon: Settings, section: "display" },
  PROFILE,
];
const SIDEBAR: Item[] = [
  PROFILE,
  HOME,
  THEMES,
  { label: "Display", icon: Monitor, section: "display" },
  { label: "Weather", icon: CloudSun, section: "weather" },
  { label: "Help", icon: BookOpen, section: "more" },
];

function Entry({
  label,
  icon: Shape,
  first,
  onPress,
}: Item & { first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      hasTVPreferredFocus={first}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ focused }) => [styles.item, focused && styles.focused]}
    >
      {({ focused }) => {
        const color = focused ? colors.dark : colors.text;
        return (
          <>
            <Shape size={ICON} color={color} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </>
        );
      }}
    </Pressable>
  );
}

/**
 * The way around for the remote, as on Google TV
 * (components/signage/tv-nav.tsx): a bar, and past its left end a sidebar with
 * everything. Left opens the sidebar, right or Back closes it.
 *
 * Only one of them is there at a time, so the highlight can't end up behind
 * the other.
 */
export function Navigation({
  onOpen,
}: {
  onOpen: (section: SettingsSection) => void;
}) {
  const [hidden, , hide] = useIdle(HIDE_MS);
  const [sidebar, setSidebar] = useState(false);
  if (hidden && sidebar) setSidebar(false);

  // The press that brings the bar back must not press Home as well.
  const shownAt = useRef(0);
  useEffect(() => {
    if (!hidden) shownAt.current = Date.now();
  }, [hidden]);
  const choose = ({ section }: Item) => {
    if (section) onOpen(section);
    else if (Date.now() - shownAt.current > SAME_PRESS_MS) hide();
  };

  if (hidden) {
    // Keeps the highlight, or the remote would have nothing to talk to.
    return (
      <Pressable
        hasTVPreferredFocus
        accessibilityLabel="Show the menu"
        style={StyleSheet.absoluteFill}
      />
    );
  }
  if (sidebar) {
    return <Sidebar onChoose={choose} onClose={() => setSidebar(false)} />;
  }
  return (
    <View style={styles.barRoom} pointerEvents="box-none">
      <TVFocusGuideView style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open the menu"
          onFocus={() => setSidebar(true)}
          style={styles.open}
        >
          <PanelLeft size={ICON} color={colors.muted} />
        </Pressable>
        {BAR.map((item) => (
          <Entry
            key={item.label}
            {...item}
            first={item === HOME}
            onPress={() => choose(item)}
          />
        ))}
      </TVFocusGuideView>
    </View>
  );
}

function Sidebar({
  onChoose,
  onClose,
}: {
  onChoose: (item: Item) => void;
  onClose: () => void;
}) {
  useBack(onClose);
  useRight(onClose);
  return (
    <View style={styles.sidebar}>
      {SIDEBAR.map((item) => (
        <Entry
          key={item.label}
          {...item}
          first={item === HOME}
          onPress={() => onChoose(item)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  barRoom: {
    position: "absolute",
    // Apple keeps this much clear, because some TVs cut off the edge.
    bottom: 60,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.barEdge,
    backgroundColor: colors.bar,
  },
  open: { paddingLeft: 24, paddingRight: 14, paddingVertical: 20 },
  item: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    paddingHorizontal: 32,
    borderRadius: 999,
    borderWidth: 6,
    borderColor: "transparent",
  },
  focused: { borderColor: colors.focus, backgroundColor: colors.text },
  label: { fontSize: 34, fontFamily: fonts.semibold },
  sidebar: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 640,
    justifyContent: "center",
    gap: 12,
    paddingLeft: 80,
    paddingRight: 56,
    backgroundColor: colors.dark,
  },
});
