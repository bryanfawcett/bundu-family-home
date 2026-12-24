import { createContext, useContext, type ReactNode } from "react";
import { StatusBar, useColorScheme } from "react-native";
import { mzizi } from "../colors";

/**
 * Mzizi's colours for the app's own pages, as on the website (`.mzizi-page` in
 * app/globals.css). They follow the phone's light or dark mode.
 */
const dark = {
  ...mzizi,
  /** Behind the person's own messages, and the safety advice, as on the website. */
  mine: "#2a1f3d",
  mineBorder: "#4f3f6e",
};
export type Colours = typeof dark;

const light: Colours = {
  background: "#f3f3f1",
  text: "#373635",
  card: "#eeeeec",
  open: "#e5e4e1",
  muted: "#504f4e",
  primary: "#4b0082",
  onPrimary: "#ffffff",
  destructive: "#98201a",
  border: "#e7e5e0",
  controlBorder: "#787774",
  ring: "#0047ab",
  mine: "#ede9fe",
  mineBorder: "#ddd6fe",
};

const ColoursContext = createContext(light);

export function ColoursProvider({ children }: { children: ReactNode }) {
  const isDark = useColorScheme() === "dark";
  return (
    <ColoursContext value={isDark ? dark : light}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      {children}
    </ColoursContext>
  );
}

/** What is around the Home page, whose scenes are dark in either mode. */
export function DarkColours({ children }: { children: ReactNode }) {
  return (
    <ColoursContext value={dark}>
      <StatusBar barStyle="light-content" />
      {children}
    </ColoursContext>
  );
}

export const useColours = () => useContext(ColoursContext);
