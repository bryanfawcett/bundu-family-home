import { useContext } from "react";
import { StyleSheet, View } from "react-native";
import type { Light } from "../../../lib/signage/daylight";
import { Daylit } from "./daylit";
import { LightContext } from "./light";

/** As on the site (components/themes/plain-backdrop.tsx), in its tokens. */
const COLOURS: Record<Light, [from: string, via: string, to: string]> = {
  dawn: ["#001c3d", "#2e004d", "#5d4037"], // blue-900, purple-800, gold
  day: ["#003880", "#002a5c", "#003880"], // blue-700, blue-800, blue-700
  dusk: ["#1e0033", "#2e004d", "#5d4037"], // purple-900, purple-800, gold
  night: ["#0f172a", "#1e003333", "#0f172a"], // slate-900, purple-900/20
};

function Plain() {
  const colours = COLOURS[useContext(LightContext)];
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: "#0f172a", // slate-900, under what is see-through
          backgroundImage: `linear-gradient(to bottom right, ${colours.join(", ")})`,
        },
      ]}
    />
  );
}

/** The normal look's background. */
export const PlainBackdrop = () => (
  <Daylit>
    <Plain />
  </Daylit>
);
