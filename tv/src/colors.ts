/** The site's tokens (app/globals.css). __tests__/app/colours.test.ts keeps them the same. */
export const colors = {
  background: "#0e0d0c", // --color-page-auth
  text: "#fafaf9", // --color-stone-50
  focus: "#d9cfcc", // --color-display-ring
  muted: "#d6d3d1", // --color-stone-300
  control: "#292524", // --color-stone-800
  bar: "#1c1917", // --color-stone-900
  barEdge: "#44403c", // --color-stone-700
  dark: "#0c0a09", // --color-stone-950
};

/** Bundu Family's main colour, on the site too (--color-baobab). */
export const baobab = "#4e342e";

/** Mzizi's own dark colours, which settings on a TV keep whatever the theme. */
export const mzizi = {
  background: "#0e0d0c",
  text: "#e5e5e3",
  card: "#131211",
  open: "#1e1d1a", // --color-muted
  muted: "#ccccca", // --color-muted-foreground
  primary: "#d9cfcc",
  onPrimary: "#0e0d0c",
  destructive: "#f3c0bd",
  border: "#2a2927",
  controlBorder: "#818180",
  ring: "#d9cfcc",
};

/** The same names in light, for phones and tablets (`.mzizi-page`). */
export const mziziLight: typeof mzizi = {
  background: "#f3f3f1",
  text: "#373635",
  card: "#eeeeec",
  open: "#e5e4e1",
  muted: "#504f4e",
  primary: baobab,
  onPrimary: "#ffffff",
  destructive: "#98201a",
  border: "#e7e5e0",
  controlBorder: "#787774",
  ring: baobab,
};

/** The seven African minerals, from the top (components/ui/mineral-strip.tsx). */
export const minerals = [
  "#0047ab", // --color-cobalt
  "#4b0082", // --color-tanzanite
  "#004d40", // --color-malachite
  "#5d4037", // --color-gold
  "#a0522d", // --color-terracotta
  "#283593", // --color-sodalite
  "#bf5a36", // --color-copper
];
