import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../colors";

interface ButtonProps {
  children: ReactNode;
  onPress: () => void;
  /** Takes the highlight when the screen opens. */
  first?: boolean;
  chosen?: boolean;
  /** "On" or "Off", at the far end of a switch. */
  value?: string;
}

/** Everything the remote can land on, with a highlight to see from the sofa. */
export function Button({
  children,
  onPress,
  first,
  chosen,
  value,
}: ButtonProps) {
  return (
    <Pressable
      hasTVPreferredFocus={first}
      accessibilityRole={value ? "switch" : "button"}
      accessibilityState={
        value ? { checked: value === "On" } : { selected: chosen }
      }
      onPress={onPress}
      style={({ focused }) => [
        styles.button,
        chosen && styles.chosen,
        focused && styles.focused,
      ]}
    >
      <Text style={[styles.label, chosen && styles.chosenLabel]}>
        {children}
      </Text>
      {value && <Text style={styles.label}>{value}</Text>}
    </Pressable>
  );
}

/** A full screen that says what went wrong and what to do about it. */
export function Message({
  heading,
  detail,
  action,
  onPress,
}: {
  heading: string;
  detail: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.message}>
      <Text style={styles.heading}>{heading}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <Button first onPress={onPress}>
        {action}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 24,
    paddingHorizontal: 34,
    borderRadius: 999,
    borderWidth: 6,
    borderColor: "transparent",
    backgroundColor: colors.control,
  },
  chosen: { backgroundColor: colors.text },
  focused: { borderColor: colors.focus, transform: [{ scale: 1.04 }] },
  label: { color: colors.text, fontSize: 30, fontWeight: "500" },
  chosenLabel: { color: colors.dark, fontWeight: "600" },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  heading: { color: colors.text, fontSize: 60, fontWeight: "600" },
  detail: {
    color: colors.text,
    fontSize: 34,
    marginTop: 24,
    marginBottom: 48,
  },
});
