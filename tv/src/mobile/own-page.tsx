import { Children, useContext, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { HEXAGONS, profileInitials } from "../../../lib/profile-card";
import { fonts, Text } from "../apple/text";
import { minerals } from "../colors";
import { Settings, User, Users } from "../icons";
import { useColours } from "./look";
import { BackLink, FootContext, SmallWords, Words } from "./parts";
import { whoIs, type StatusProps } from "./status-cards";
import { isWide } from "./words";

/**
 * Profile and Settings: Mzizi's card and tabs, the same on both and on the
 * website (components/profile/own-pages.tsx).
 */

export type PersonProps = StatusProps;
const COLUMNS_WIDTH = 1024;

type OwnView = "profile" | "settings";

/** The seven minerals as a band of hexagons, from the Bundu mark. */
function Band({ height }: { height: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height={height}
        viewBox="0 0 1080 150"
        preserveAspectRatio="xMidYMid slice"
      >
        {HEXAGONS.map(({ points, tone }) => (
          <Polygon key={points} points={points} fill={minerals[tone]} />
        ))}
      </Svg>
    </View>
  );
}

function OwnCard({
  view,
  person,
  wide,
  onSwitch,
}: {
  view: OwnView;
  person: PersonProps;
  wide: boolean;
  onSwitch: () => void;
}) {
  const colours = useColours();
  const settings = view === "settings";
  const { name, isParent } = whoIs(person);
  const { data, failed } = person.status;
  const row = settings || wide;
  const photo = settings ? (wide ? 84 : 66) : wide ? 135 : 119;
  const band = settings ? (wide ? 96 : 63) : wide ? 150 : 105;
  const [Corner, label] = settings
    ? [User, "Profile"]
    : ([Settings, "Settings"] as const);
  const initials = profileInitials(name ?? "");
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      <Band height={band} />
      <View style={[styles.body, row && styles.bodyRow, wide && styles.wide]}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.photo,
            {
              width: photo + 10,
              height: photo + 10,
              marginTop: settings ? -28 : -65,
              borderColor: colours.card,
              backgroundColor: colours.primary,
            },
          ]}
        >
          {initials ? (
            <Text
              allowFontScaling={false}
              style={[
                styles.initials,
                { color: colours.onPrimary, fontSize: photo * 0.345 },
              ]}
            >
              {initials}
            </Text>
          ) : (
            <User size={photo / 2} color={colours.onPrimary} />
          )}
        </View>
        <View style={[styles.who, row && styles.whoRow]}>
          <Text
            accessibilityRole="header"
            style={[
              styles.name,
              row ? styles.left : styles.middle,
              { color: colours.text },
            ]}
          >
            {settings ? "Settings" : (name ?? "You")}
          </Text>
          {settings ? (
            name && <SmallWords>{name}</SmallWords>
          ) : !data ? (
            <Words muted style={!row && styles.middle}>
              {failed
                ? "Who is signed in can't be shown right now."
                : "Looking up who is signed in"}
            </Words>
          ) : (
            <>
              <View style={styles.detail}>
                <Users size={17} color={colours.text} />
                <Words>
                  {isParent ? "Parent in your family" : "Member of your family"}
                </Words>
              </View>
              {/* A child's page has nothing that could be passed on to a stranger. */}
              {isParent && data.email && <SmallWords>{data.email}</SmallWords>}
            </>
          )}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onSwitch}
        style={({ pressed }) => [
          styles.corner,
          { backgroundColor: pressed ? colours.open : colours.background },
        ]}
      >
        <Corner size={21} color={colours.text} />
        <Text style={[styles.cornerLabel, { color: colours.text }]}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

function Tabs<T extends string>({
  tabs,
  value,
  wide,
  onChange,
}: {
  tabs: readonly { id: T; label: string }[];
  value: T;
  wide: boolean;
  onChange: (id: T) => void;
}) {
  const colours = useColours();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.tabs, { borderColor: colours.border }]}
    >
      {tabs.map(({ id, label }) => {
        const active = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(id)}
            style={[
              styles.tab,
              { borderColor: active ? colours.primary : "transparent" },
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                wide && styles.tabLabelWide,
                { color: active ? colours.primary : colours.text },
                active && { fontFamily: fonts.semibold },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Title({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { color: useColours().text }]}
    >
      {children}
    </Text>
  );
}

/** Two sections next to each other, where there is room for that. */
export function Columns({ children }: { children: ReactNode }) {
  const wide = useWindowDimensions().width >= COLUMNS_WIDTH;
  return (
    <View style={[styles.sections, wide && styles.columns]}>
      {Children.map(children, (child) => (
        <View style={wide ? styles.column : styles.narrow}>{child}</View>
      ))}
    </View>
  );
}

/** Rows in a card under a title, as the website's SettingsSection. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const colours = useColours();
  return (
    <View style={styles.section}>
      <Title>{title}</Title>
      {description && (
        <Words muted style={styles.description}>
          {description}
        </Words>
      )}
      <View
        style={[
          styles.rows,
          { backgroundColor: colours.card, borderColor: colours.border },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export function OwnPage<T extends string>({
  view,
  person,
  tabs,
  tab,
  section,
  onTab,
  onSwitch,
  children,
}: {
  view: OwnView;
  person: PersonProps;
  tabs: readonly { id: T; label: string }[];
  tab: T;
  /** The title of what a row opened, in place of its tab. */
  section?: string;
  onTab: (id: T) => void;
  onSwitch: () => void;
  children: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const wide = isWide(width, height);
  const paddingBottom = useContext(FootContext);
  return (
    <ScrollView
      // Another part starts at its top.
      key={section ?? "tabs"}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.page, { paddingBottom }]}
    >
      <OwnCard view={view} person={person} wide={wide} onSwitch={onSwitch} />
      <Tabs tabs={tabs} value={tab} wide={wide} onChange={onTab} />
      {section ? (
        <View style={styles.open}>
          <BackLink
            label={tabs.find(({ id }) => id === tab)?.label ?? "Back"}
            onPress={() => onTab(tab)}
          />
          <Title>{section}</Title>
          {children}
        </View>
      ) : (
        children
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 1024,
    alignSelf: "center",
    gap: 14,
    paddingHorizontal: 17,
    paddingTop: 14,
  },
  card: { overflow: "hidden", borderRadius: 21, borderWidth: 1 },
  body: {
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 14,
    paddingBottom: 17,
  },
  bodyRow: { flexDirection: "row", gap: 12, paddingBottom: 12 },
  wide: { gap: 24, paddingHorizontal: 28, paddingBottom: 17 },
  photo: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 5,
  },
  initials: { fontFamily: fonts.pageTitle },
  who: { alignSelf: "stretch", alignItems: "center", gap: 3 },
  whoRow: { flex: 1, alignItems: "flex-start", paddingTop: 5 },
  name: { fontSize: 25, lineHeight: 33, fontFamily: fonts.pageTitle },
  left: { textAlign: "left" },
  middle: { textAlign: "center" },
  detail: { flexDirection: "row", alignItems: "center", gap: 7 },
  corner: {
    position: "absolute",
    top: 11,
    right: 11,
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 14,
    borderRadius: 23,
    boxShadow: "0 3px 7px rgba(0, 0, 0, 0.2)",
  },
  cornerLabel: { fontSize: 14, lineHeight: 21, fontFamily: fonts.semibold },
  tabs: { maxWidth: 672, flexDirection: "row", borderBottomWidth: 1 },
  tab: {
    flexGrow: 1,
    minHeight: 49,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    borderBottomWidth: 3,
  },
  tabLabel: { fontSize: 14, lineHeight: 21 },
  tabLabelWide: { fontSize: 17, lineHeight: 26 },
  title: {
    paddingHorizontal: 5,
    fontSize: 21,
    lineHeight: 27,
    fontFamily: fonts.pageTitle,
  },
  sections: { gap: 21 },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1 },
  narrow: { maxWidth: 672 },
  section: { maxWidth: 672, gap: 7 },
  description: { paddingHorizontal: 5, paddingBottom: 7 },
  rows: {
    paddingVertical: 7,
    paddingHorizontal: 21,
    borderRadius: 14,
    borderWidth: 1,
  },
  open: { width: "100%", maxWidth: 672, gap: 14 },
});
