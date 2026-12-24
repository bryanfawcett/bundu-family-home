import { createContext, useContext, type ReactNode } from "react";
import { StatusBar, useColorScheme } from "react-native";
import { mzizi, mziziLight } from "../colors";

/**
 * Mzizi's colours for the app's own pages, as on the website. They follow the
 * phone's light or dark mode.
 */
export type Colours = typeof mzizi;

const ColoursContext = createContext(mziziLight);

export function ColoursProvider({ children }: { children: ReactNode }) {
  const isDark = useColorScheme() === "dark";
  return (
    <ColoursContext value={isDark ? mzizi : mziziLight}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      {children}
    </ColoursContext>
  );
}

/** What is around the Home page, whose scenes are dark in either mode. */
export function DarkColours({ children }: { children: ReactNode }) {
  return (
    <ColoursContext value={mzizi}>
      <StatusBar barStyle="light-content" />
      {children}
    </ColoursContext>
  );
}

export const useColours = () => useContext(ColoursContext);
