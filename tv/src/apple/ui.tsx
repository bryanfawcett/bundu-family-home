import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors } from "../colors";
import { fonts, Text } from "./text";

interface ButtonProps {
  children: ReactNode;
  onPress: () => void;
  /** Takes the highlight when the screen opens. */
  first?: boolean;
  chosen?: boolean;
}

/** Everything the remote can land on, with a highlight to see from the sofa. */
export function Button({ children, onPress, first, chosen }: ButtonProps) {
  return (
    <Pressable
      hasTVPreferredFocus={first}
      accessibilityRole="button"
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
    paddingHorizontal: 34,
    borderRadius: 999,
    borderWidth: 6,
    borderColor: "transparent",
    backgroundColor: colors.control,
  },
  chosen: { backgroundColor: colors.text },
  focused: { borderColor: colors.focus, transform: [{ scale: 1.04 }] },
  label: { color: colors.text, fontSize: 30, fontFamily: fonts.medium },
  chosenLabel: { color: colors.dark, fontFamily: fonts.semibold },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  heading: { color: colors.text, fontSize: 60, fontFamily: fonts.semibold },
  detail: {
    color: colors.text,
    fontSize: 34,
    marginTop: 24,
    marginBottom: 48,
  },
});
