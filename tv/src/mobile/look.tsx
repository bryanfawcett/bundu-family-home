import { createContext, useContext, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { mzizi } from "../colors";

/**
 * Mzizi's colours for the app's own pages, as on the website (`.mzizi-page` in
 * app/globals.css). They follow the phone's light or dark mode.
 */
const dark = {
  ...mzizi,
  onDestructive: "#0e0d0c",
  /** Behind the person's own messages, and the safety advice. */
  mine: "#2a1f3d",
  mineBorder: "#4f3f6e",
  warning: "#33270a",
  onWarning: "#f7dd9a",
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
  onDestructive: "#ffffff",
  border: "#e7e5e0",
  controlBorder: "#787774",
  ring: "#0047ab",
  mine: "#ede9fe",
  mineBorder: "#ddd6fe",
  warning: "#fffbeb",
  onWarning: "#92400e",
};

const ColoursContext = createContext(light);

export function ColoursProvider({ children }: { children: ReactNode }) {
  return (
    <ColoursContext value={useColorScheme() === "dark" ? dark : light}>
      {children}
    </ColoursContext>
  );
}

export const useColours = () => useContext(ColoursContext);
