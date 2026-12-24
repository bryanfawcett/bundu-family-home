import { Platform, StyleSheet, Text as PlainText } from "react-native";
import type { TextProps } from "react-native";

/**
 * Mzizi's typefaces, the same ones as on the website. The files are built into
 * the app by app.json. Apple knows them by the names inside the files, and
 * Android by the files' own names. Letters a file doesn't have, such as emoji,
 * come from the system's fonts.
 */
export const fonts = Platform.select({
  android: {
    light: "NotoSans_300Light",
    regular: "NotoSans_400Regular",
    medium: "NotoSans_500Medium",
    semibold: "NotoSans_600SemiBold",
    pageTitle: "NotoSerif_700Bold",
    code: "JetBrainsMono_600SemiBold",
  },
  default: {
    light: "NotoSans-Light",
    regular: "NotoSans-Regular",
    medium: "NotoSans-Medium",
    semibold: "NotoSans-SemiBold",
    pageTitle: "NotoSerif-Bold",
    code: "JetBrainsMono-SemiBold",
  },
});

/** React Native's Text in Noto Sans. For another weight, set `fontFamily`. */
export function Text({ style, ...props }: TextProps) {
  return <PlainText {...props} style={[styles.text, style]} />;
}

const styles = StyleSheet.create({ text: { fontFamily: fonts.regular } });
