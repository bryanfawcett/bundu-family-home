import type { ImageSourcePropType } from "react-native";

const FILES = require.context(
  "../../../public/themes",
  true,
  /^\.\/(african-christmas|new-year|northern-christmas)\/.+\.webp$/,
);

/** A theme picture that the app carries, by its address on the site. */
export const themeFile = (address: string): ImageSourcePropType =>
  FILES(address.replace("/themes/", "./"));
