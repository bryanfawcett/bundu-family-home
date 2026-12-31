import {
  createContext,
  useContext,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, Text } from "../apple/text";
import { useColours } from "./look";
import { ChevronLeft, ChevronRight, Minus, Plus, type Icon } from "../icons";

/** Mzizi's cards, rows and buttons, for a finger instead of a remote. */

/** Mzizi's smallest body text. */
export const BODY = 17;
const ICON = 22;

export function Words({
  muted,
  bold,
  style,
  ...props
}: TextProps & { muted?: boolean; bold?: boolean }) {
  const colours = useColours();
  return (
    <Text
      {...props}
      style={[
        styles.words,
        { color: muted ? colours.muted : colours.text },
        bold && { fontFamily: fonts.semibold },
        style,
      ]}
    />
  );
}

/** Mzizi's smallest text, for what matters least. */
export function SmallWords({ children }: { children: string }) {
  return (
    <Text style={[styles.small, { color: useColours().muted }]}>
      {children}
    </Text>
  );
}

export function Bullets({ lines }: { lines: readonly string[] }) {
  return lines.map((line) => (
    <View key={line} style={styles.bullet}>
      <Words>{"\u2022"}</Words>
      <Words style={styles.fill}>{line}</Words>
    </View>
  ));
}

/** Says what went wrong, out loud too. */
export function Problem({ children }: { children: string }) {
  const colours = useColours();
  if (!children) return null;
  return (
    <Words
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ color: colours.destructive }}
    >
      {children}
    </Words>
  );
}

export function Button({
  children,
  icon: Shape,
  kind = "primary",
  selected,
  disabled,
  accessibilityLabel,
  onPress,
  style,
}: {
  children: string;
  icon?: Icon;
  kind?: "primary" | "outline" | "destructive";
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colours = useColours();
  const { fill, color } = {
    primary: { fill: colours.primary, color: colours.onPrimary },
    destructive: { fill: colours.destructive, color: colours.background },
    outline: { fill: undefined, color: colours.text },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill, borderColor: fill ?? colours.controlBorder },
        (pressed || disabled) && styles.faint,
        style,
      ]}
    >
      {Shape && <Shape size={ICON} color={color} />}
      <Text style={[styles.buttonLabel, { color }]}>{children}</Text>
    </Pressable>
  );
}

/** A round button with only a picture on it, and its name for screen readers. */
export function IconButton({
  icon: Shape,
  label,
  primary,
  raised,
  disabled,
  onPress,
  style,
}: {
  icon: Icon;
  label: string;
  primary?: boolean;
  /** Floats over something, so it needs its own background. */
  raised?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        primary && { backgroundColor: colours.primary },
        raised && {
          backgroundColor: colours.card,
          borderColor: colours.controlBorder,
          borderWidth: 1,
        },
        (pressed || disabled) && styles.faint,
        style,
      ]}
    >
      <Shape size={ICON} color={primary ? colours.onPrimary : colours.text} />
    </Pressable>
  );
}

/** A value that moves one step at a time, back or on. */
export function Stepper({
  label,
  text,
  less,
  more,
  onStep,
}: {
  label: string;
  text: string;
  /** What each button does, for someone who can't see it. */
  less: string;
  more: string;
  onStep: (by: -1 | 1) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Words style={styles.stepperLabel}>{label}</Words>
      <IconButton
        icon={Minus}
        label={`${label}: ${less}`}
        raised
        onPress={() => onStep(-1)}
      />
      <Words
        bold
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label} ${text}`}
        style={styles.stepperText}
      >
        {text}
      </Words>
      <IconButton
        icon={Plus}
        label={`${label}: ${more}`}
        raised
        onPress={() => onStep(1)}
      />
    </View>
  );
}

export function Input({
  style,
  ...props
}: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const colours = useColours();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colours.muted}
      selectionColor={colours.primary}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...props}
      style={[
        styles.input,
        {
          color: colours.text,
          backgroundColor: colours.background,
          borderColor: focused ? colours.ring : colours.controlBorder,
        },
        style,
      ]}
    />
  );
}

export function Card({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  const colours = useColours();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colours.card, borderColor: colours.border },
      ]}
    >
      {title && (
        <View style={styles.cardHeader}>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { color: colours.text }]}
          >
            {title}
          </Text>
          {description && <Words muted>{description}</Words>}
        </View>
      )}
      {children}
    </View>
  );
}

export function PageTitle({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.pageTitle, { color: useColours().text }]}
    >
      {children}
    </Text>
  );
}

/**
 * Comes up from the foot of the screen, over the page. Render it only while it
 * is open.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType="fade"
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={onClose}
    >
      <View style={styles.behind}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={styles.fill}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: colours.card, borderColor: colours.border },
          ]}
        >
          <ScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: Math.max(21, insets.bottom) },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[styles.cardTitle, { color: colours.text }]}
            >
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Room at the foot of a page, for the bar that floats over it. */
export const FootContext = createContext(0);

/** Where a page belongs to another one: the website's BACK_LINK. */
interface Back {
  label: string;
  onPress: () => void;
}

export function BackLink({ label, onPress }: Back) {
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.faint]}
    >
      <ChevronLeft size={24} color={colours.primary} />
      <Words bold style={{ color: colours.primary }}>
        {label}
      </Words>
    </Pressable>
  );
}

/**
 * The title and the content of a page, as the website's PageBody
 * (components/layout/reading-page.tsx).
 */
export function Page({
  title,
  intro,
  back,
  children,
}: {
  title: string;
  intro?: ReactNode;
  back?: Back;
  children: ReactNode;
}) {
  const paddingBottom = useContext(FootContext);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.page, { paddingBottom }]}
    >
      {back && <BackLink {...back} />}
      <PageTitle>{title}</PageTitle>
      {intro}
      {children}
    </ScrollView>
  );
}

const usePressed = () => {
  const { open } = useColours();
  return ({ pressed }: { pressed: boolean }) => [
    styles.row,
    pressed && { backgroundColor: open },
  ];
};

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
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked }}
      onPress={onChange}
      style={usePressed()}
    >
      <View style={styles.fill}>
        <Words>{label}</Words>
        {description && <Words muted>{description}</Words>}
      </View>
      <Words muted>{checked ? "On" : "Off"}</Words>
      <View
        style={[
          styles.track,
          checked
            ? { borderColor: colours.primary, backgroundColor: colours.primary }
            : {
                borderColor: colours.controlBorder,
                backgroundColor: colours.background,
              },
        ]}
      >
        <View
          style={[
            styles.knob,
            checked
              ? { alignSelf: "flex-end", backgroundColor: colours.onPrimary }
              : { backgroundColor: colours.controlBorder },
          ]}
        />
      </View>
    </Pressable>
  );
}

/** A row that opens a page or does something, as on the website. */
export function SettingsLinkRow({
  icon: Shape,
  label,
  value,
  tone,
  onPress,
}: {
  icon: Icon;
  label: string;
  /** What it leads to or stands on now, under the label. */
  value?: string;
  tone?: "danger";
  onPress: () => void;
}) {
  const colours = useColours();
  const color = tone ? colours.destructive : colours.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={usePressed()}
    >
      <Shape size={ICON} color={color} />
      <View style={styles.fill}>
        <Words style={{ color }}>{label}</Words>
        {value && <Words muted>{value}</Words>}
      </View>
      {!tone && <ChevronRight size={ICON} color={colours.muted} />}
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
    <View style={styles.pills}>
      {options.map(({ id, name }) => (
        <Button
          key={id}
          kind={id === value ? "primary" : "outline"}
          selected={id === value}
          onPress={() => onChange(id)}
        >
          {name}
        </Button>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center", gap: 9 },
  stepperLabel: { flex: 1 },
  stepperText: { minWidth: 76, textAlign: "center" },
  bullet: { flexDirection: "row", gap: 9 },
  words: { fontSize: BODY, lineHeight: 26 },
  small: { fontSize: 14, lineHeight: 21 },
  faint: { opacity: 0.6 },
  fill: { flex: 1 },
  button: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  round: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
  },
  buttonLabel: {
    fontSize: BODY,
    fontFamily: fonts.semibold,
    textAlign: "center",
    flexShrink: 1,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 24,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: BODY,
  },
  card: { gap: 16, padding: 20, borderRadius: 14, borderWidth: 1 },
  cardHeader: { gap: 4 },
  cardTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.semibold },
  page: {
    width: "100%",
    maxWidth: 672,
    alignSelf: "center",
    gap: 21,
    paddingHorizontal: 17,
    paddingTop: 28,
  },
  back: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginLeft: -7,
    paddingRight: 17,
  },
  pageTitle: { fontSize: 35, lineHeight: 45, fontFamily: fonts.pageTitle },
  behind: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.5)" },
  sheet: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "85%",
    alignSelf: "center",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  sheetContent: { gap: 14, paddingHorizontal: 21, paddingTop: 21 },
  // Rows line their text up with the card's title, not with their own edge.
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 7,
    marginHorizontal: -12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  track: {
    width: 44,
    height: 28,
    justifyContent: "center",
    paddingHorizontal: 3,
    borderRadius: 14,
    borderWidth: 1,
  },
  knob: { width: 20, height: 20, borderRadius: 10 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
