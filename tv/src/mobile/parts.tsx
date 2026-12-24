import { useState, type ComponentType, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { fonts, Text } from "../apple/text";
import { useColours } from "./look";

/** Mzizi's cards, rows and buttons, for a finger instead of a remote. */

export type Icon = ComponentType<{ size: number; color: string }>;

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
  kind?: "primary" | "outline";
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colours = useColours();
  const primary = kind === "primary";
  const color = primary ? colours.onPrimary : colours.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: colours.primary, borderColor: colours.primary }
          : { borderColor: colours.controlBorder },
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

export function Input({ style, ...props }: TextInputProps) {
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

const usePressed = () => {
  const { open } = useColours();
  return ({ pressed }: { pressed: boolean }) => [
    styles.row,
    pressed && { backgroundColor: open },
  ];
};

export function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const colours = useColours();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onChange}
      style={usePressed()}
    >
      <Words style={styles.fill}>{label}</Words>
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

export function ActionRow({
  icon: Shape,
  label,
  destructive,
  onPress,
}: {
  icon: Icon;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}) {
  const colours = useColours();
  const color = destructive ? colours.destructive : colours.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={usePressed()}
    >
      <Shape size={ICON} color={color} />
      <Words style={[styles.fill, { color }]}>{label}</Words>
      {!destructive && <ChevronRight size={ICON} color={colours.muted} />}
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
  words: { fontSize: BODY, lineHeight: 26 },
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: BODY,
  },
  card: { gap: 16, padding: 20, borderRadius: 14, borderWidth: 1 },
  cardHeader: { gap: 4 },
  cardTitle: { fontSize: 20, lineHeight: 28, fontFamily: fonts.semibold },
  pageTitle: { fontSize: 30, lineHeight: 40, fontFamily: fonts.pageTitle },
  // Rows line their text up with the card's title, not with their own edge.
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
