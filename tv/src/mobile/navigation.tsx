import type { ReactNode } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, Text } from "../apple/text";
import { minerals, mzizi } from "../colors";
import {
  BookOpen,
  Download,
  House,
  MessageCircle,
  Palette,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Video,
  X,
  type Icon,
} from "../icons";
import { useColours } from "./look";
import { IconButton, Words } from "./parts";
import { useOpenSite } from "./site-page";

/**
 * The header, the sidebar and the floating bar, with the same sections in the
 * same order as on the website (components/layout/app-nav.tsx).
 */

/** Apple allows only the central bank's rates there (use-apple-app.ts). */
export const RATES_TITLE =
  Platform.OS === "ios" ? "Exchange rates" : "Stocks and exchange rates";

export type PageId =
  "home" | "family" | "call" | "themes" | "profile" | "settings" | "search";
export type ProfileTab = "you" | "family";
export type ProfilePart = ProfileTab | "name" | "addresses";
export type SettingsTab = "general" | "privacy" | "security";
export type SettingsPart =
  | SettingsTab
  | "display"
  | "weather"
  | "notifications"
  | "widgets"
  | "delete-account";
/** Opens a page, on a part of it when it has some. Without one it is the first. */
export type Part = "people" | "chat" | "board" | ProfilePart | SettingsPart;
export type Open = (page: PageId, part?: Part) => void;

interface Item {
  id: PageId;
  label: string;
  icon: Icon;
}

const HOME: Item = { id: "home", label: "Home", icon: House };
const FAMILY: Item = { id: "family", label: "Family", icon: MessageCircle };
const CALL: Item = { id: "call", label: "Call", icon: Video };
const THEMES: Item = { id: "themes", label: "Themes", icon: Palette };
const PROFILE: Item = { id: "profile", label: "Profile", icon: User };

/** Under the clock, the notch or the status bar. */
export const headerHeight = (wide: boolean) => (wide ? 70 : 63);
const BAR = 70;
const BAR_BELOW = 21;
const barBelow = (inset: number) => Math.max(BAR_BELOW, inset);
/** What a page needs at its foot to come out from under the bar. */
export const barClearance = (inset: number) => BAR + barBelow(inset) + 14;

/** The seven African minerals down the left edge of every page. */
export function MineralStrip() {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.strip}
    >
      {minerals.map((colour) => (
        <View key={colour} style={[styles.fill, { backgroundColor: colour }]} />
      ))}
    </View>
  );
}

/** The wild dog, Bundu Family's mark. */
function Mark() {
  const dark = useColours() === mzizi;
  return (
    <Image
      source={
        dark
          ? require("../../../public/icons/bundu-family-dark.png")
          : require("../../../public/icons/bundu-family-light.png")
      }
      style={styles.mark}
    />
  );
}

/** The mark says "Bundu". */
function ShortName() {
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={1.3}
      style={[styles.name, { color: useColours().text }]}
    >
      Family
    </Text>
  );
}

export function Header({
  page,
  wide,
  nameless,
  clear,
  onOpen,
  onMenu,
}: {
  page: PageId;
  /** A tablet has the main sections here, and no bar. */
  wide: boolean;
  /** The narrowest phones have room for the mark only. */
  nameless: boolean;
  /** Lies over a picture instead of on a page. */
  clear: boolean;
  onOpen: Open;
  onMenu: () => void;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        {
          height: headerHeight(wide) + insets.top,
          paddingTop: insets.top,
          paddingLeft: (wide ? 28 : 21) + insets.left,
          paddingRight: (wide ? 28 : 17) + insets.right,
        },
        clear
          ? styles.clear
          : {
              backgroundColor: colours.background,
              borderColor: colours.border,
              borderBottomWidth: 1,
            },
      ]}
    >
      <IconButton
        icon={PanelLeft}
        label="Open the menu"
        onPress={onMenu}
        style={styles.menu}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bundu Family, Home"
        onPress={() => onOpen("home")}
        style={styles.brand}
      >
        <Mark />
        {!nameless && <ShortName />}
      </Pressable>
      <View style={styles.sections}>
        {wide &&
          [HOME, FAMILY, THEMES].map(({ id, label }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: id === page }}
              onPress={() => onOpen(id)}
              style={[
                styles.section,
                id === page && { backgroundColor: colours.open },
              ]}
            >
              <Words muted={id !== page} style={styles.medium}>
                {label}
              </Words>
            </Pressable>
          ))}
      </View>
      <View style={[styles.capsule, { backgroundColor: colours.primary }]}>
        {(
          [
            { id: "search", label: "Search", icon: Search },
            { ...CALL, label: "Family call" },
            PROFILE,
          ] satisfies Item[]
        ).map(({ id, label, icon: Shape }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: id === page }}
            onPress={() => onOpen(id)}
            style={styles.capsuleButton}
          >
            {({ pressed }) => (
              <>
                {(pressed || id === page) && (
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      styles.capsuleOpen,
                      { backgroundColor: colours.onPrimary },
                    ]}
                  />
                )}
                <Shape size={23} color={colours.onPrimary} />
              </>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Floats over the foot of the page on a phone. */
export function BottomBar({
  page,
  inFlow,
  onOpen,
}: {
  page: PageId;
  /** Stands below the page instead of over it. */
  inFlow: boolean;
  onOpen: Open;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.barRoom,
        {
          paddingBottom: barBelow(insets.bottom),
          paddingLeft: 17 + insets.left,
          paddingRight: 17 + insets.right,
        },
        !inFlow && styles.floating,
        !inFlow &&
          page !== "home" && {
            backgroundImage: `linear-gradient(to top, ${colours.background} 30%, ${colours.background}00)`,
          },
      ]}
    >
      <View
        accessibilityRole="tablist"
        style={[
          styles.bar,
          { backgroundColor: colours.card, borderColor: colours.border },
        ]}
      >
        {[HOME, FAMILY, CALL, THEMES, PROFILE].map(
          ({ id, label, icon: Shape }) => {
            const active = id === page;
            const color = active ? colours.primary : colours.muted;
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => onOpen(id)}
                style={[
                  styles.tab,
                  active && { backgroundColor: colours.open },
                ]}
              >
                <Shape size={23} color={color} />
                <Text
                  // Larger text would push the five of them off a phone.
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  style={[styles.tabLabel, { color }]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          },
        )}
      </View>
    </View>
  );
}

function SidebarRow({
  label,
  icon: Shape,
  active,
  onPress,
}: {
  label: string;
  icon: Icon;
  active?: boolean;
  onPress: () => void;
}) {
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        (active || pressed) && { backgroundColor: colours.open },
      ]}
    >
      <Shape size={21} color={active ? colours.text : colours.muted} />
      <Words muted={!active} style={[styles.fill, styles.medium]}>
        {label}
      </Words>
    </Pressable>
  );
}

/** Everywhere in the app, over the page. Render it only while it is open. */
export function Sidebar({
  page,
  footer,
  onOpen,
  onClose,
}: {
  page: PageId;
  footer: ReactNode;
  onOpen: Open;
  onClose: () => void;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  const openSite = useOpenSite();
  const to = (item: Item) => ({
    ...item,
    active: item.id === page,
    onPress: () => {
      onClose();
      onOpen(item.id);
    },
  });
  const site = (label: string, icon: Icon, path: string) => ({
    label,
    icon,
    active: false,
    onPress: () => {
      onClose();
      openSite({ title: label, path });
    },
  });
  const groups = [
    {
      label: "Family",
      items: [to(HOME), to({ ...FAMILY, label: "Chat and board" }), to(CALL)],
    },
    {
      label: "This device",
      items: [
        to(THEMES),
        to({ id: "settings", label: "Settings", icon: Settings }),
        site(RATES_TITLE, TrendingUp, "/stocks"),
      ],
    },
    {
      label: "You and help",
      items: [
        to({ id: "search", label: "Search", icon: Search }),
        to(PROFILE),
        site("Install on another device", Download, "/install"),
        site("Help", BookOpen, "/help"),
        site("Privacy", ShieldCheck, "/privacy"),
      ],
    },
  ];
  return (
    <Modal
      transparent
      animationType="fade"
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={onClose}
    >
      <View style={styles.behind}>
        <View
          accessibilityViewIsModal
          style={[
            styles.sidebar,
            { backgroundColor: colours.card, borderColor: colours.border },
          ]}
        >
          <ScrollView
            contentContainerStyle={[
              styles.sidebarContent,
              {
                paddingTop: insets.top,
                paddingLeft: 12 + Math.max(6, insets.left),
                paddingBottom: Math.max(21, insets.bottom),
              },
            ]}
          >
            <View style={styles.sidebarTop}>
              <Mark />
              <View style={styles.fill}>
                <ShortName />
              </View>
              <IconButton icon={X} label="Close the menu" onPress={onClose} />
            </View>
            {groups.map(({ label, items }) => (
              <View key={label}>
                <Text style={[styles.group, { color: colours.muted }]}>
                  {label}
                </Text>
                {items.map((item) => (
                  <SidebarRow key={item.label} {...item} />
                ))}
              </View>
            ))}
            <View style={styles.footer}>{footer}</View>
          </ScrollView>
        </View>
        <Pressable
          accessibilityLabel="Close the menu"
          onPress={onClose}
          style={styles.fill}
        />
        <MineralStrip />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  medium: { fontFamily: fonts.medium },
  strip: { position: "absolute", left: 0, top: 0, bottom: 0, width: 6 },
  mark: { width: 33, height: 33 },
  name: {
    flexShrink: 1,
    fontSize: 20,
    lineHeight: 25,
    fontFamily: fonts.pageTitle,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 9 },
  clear: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    backgroundImage: "linear-gradient(to bottom, #00000099, #00000000)",
  },
  menu: { marginLeft: -9 },
  brand: {
    flexShrink: 1,
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sections: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
  },
  section: {
    minHeight: 45,
    justifyContent: "center",
    paddingHorizontal: 17,
    borderRadius: 23,
  },
  capsule: { flexDirection: "row", gap: 3, padding: 3, borderRadius: 26 },
  capsuleButton: {
    width: 45,
    height: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  capsuleOpen: { borderRadius: 23, opacity: 0.2 },
  barRoom: { paddingTop: 7 },
  floating: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 28,
  },
  bar: {
    width: "100%",
    maxWidth: 448,
    height: BAR,
    alignSelf: "center",
    flexDirection: "row",
    gap: 2,
    padding: 6,
    borderRadius: BAR / 2,
    borderWidth: 1,
    boxShadow: "0 9px 17px rgba(0, 0, 0, 0.14)",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: 29,
  },
  tabLabel: { fontSize: 14, lineHeight: 21, fontFamily: fonts.medium },
  behind: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  sidebar: { width: 326, maxWidth: "85%", borderRightWidth: 1 },
  sidebarContent: { flexGrow: 1, gap: 21, paddingRight: 12 },
  sidebarTop: {
    minHeight: 63,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 12,
  },
  group: {
    paddingHorizontal: 12,
    paddingBottom: 6,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: fonts.semibold,
  },
  row: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  footer: { flexGrow: 1, justifyContent: "flex-end", paddingLeft: 12 },
});
