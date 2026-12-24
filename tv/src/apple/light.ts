import { createContext } from "react";
import type { Light } from "../../../lib/signage/daylight";

/** The light outside, where this TV is. Everything painted follows it. */
export const LightContext = createContext<Light>("night");

/** The painted themes' darkest colour: `--night` in each theme.css. */
export const NIGHT: Record<Light, string> = {
  dawn: "#0d1442",
  day: "#002966",
  dusk: "#1a0033",
  night: "#1a0033",
};
