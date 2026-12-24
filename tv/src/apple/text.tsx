import { StyleSheet, Text as PlainText } from "react-native";
import type { TextProps } from "react-native";

/**
 * Mzizi's typefaces, the same ones as on the website. The files are built into
 * the app by app.json; these are the names inside the files. Letters a file
 * doesn't have, such as emoji, come from Apple's own fonts.
 */
export const fonts = {
  light: "NotoSans-Light",
  regular: "NotoSans-Regular",
  medium: "NotoSans-Medium",
  semibold: "NotoSans-SemiBold",
  pageTitle: "NotoSerif-Bold",
  code: "JetBrainsMono-SemiBold",
};

/** React Native's Text in Noto Sans. For another weight, set `fontFamily`. */
export function Text({ style, ...props }: TextProps) {
  return <PlainText {...props} style={[styles.text, style]} />;
}

const styles = StyleSheet.create({ text: { fontFamily: fonts.regular } });
