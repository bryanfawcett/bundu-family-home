import { readFileSync } from "node:fs";
import { contrast } from "@/lib/family-themes/contrast";
import * as app from "@/tv/src/colors";

const css = readFileSync("app/globals.css", "utf8");

/** The colours one block of globals.css sets, by name. */
const colours = (selector: string) =>
  Object.fromEntries(
    Array.from(
      css
        .slice(css.indexOf(`${selector} {`))
        .split("}")[0]
        .matchAll(/--color-([\w-]+): (#[0-9a-f]{6})/g),
      ([, name, value]) => [name, value],
    ),
  );

it.each([
  ["light", ".mzizi-page"],
  ["dark", '.mzizi-page[data-mode="dark"]'],
])("reads on the %s pages", (_, selector) => {
  const page = colours(selector);
  for (const surface of [page.background, page.card, page.muted]) {
    expect(contrast(page.foreground, surface)).toBeGreaterThan(7);
    expect(contrast(page.primary, surface)).toBeGreaterThan(7);
    expect(contrast(page.ring, surface)).toBeGreaterThan(3);
  }
  expect(contrast(page["primary-foreground"], page.primary)).toBeGreaterThan(7);
});

it("shows the remote's place on the dark screens", () => {
  const theme = colours("@theme");
  for (const dark of [theme["stone-950"], theme["page-auth"]]) {
    expect(contrast(theme["display-ring"], dark)).toBeGreaterThan(7);
  }
});

/** What the apps call the tokens of Mzizi's pages. */
const PAGE_NAMES = {
  background: "background",
  text: "foreground",
  card: "card",
  open: "muted",
  muted: "muted-foreground",
  primary: "primary",
  onPrimary: "primary-foreground",
  destructive: "destructive",
  border: "border",
  controlBorder: "control-border",
  ring: "ring",
} satisfies Record<keyof typeof app.mzizi, string>;

it("is the same in the apps", () => {
  const theme = colours("@theme");
  const named = (names: Record<string, string>, tokens: typeof theme) =>
    Object.fromEntries(
      Object.entries(names).map(([name, token]) => [name, tokens[token]]),
    );
  const light = { ...theme, ...colours(".mzizi-page") };
  const dark = { ...light, ...colours('.mzizi-page[data-mode="dark"]') };
  expect(app.mziziLight).toEqual(named(PAGE_NAMES, light));
  expect(app.mzizi).toEqual(named(PAGE_NAMES, dark));
  expect(app.colors).toEqual(
    named(
      {
        background: "page-auth",
        text: "stone-50",
        focus: "display-ring",
        muted: "stone-300",
        control: "stone-800",
        bar: "stone-900",
        barEdge: "stone-700",
        dark: "stone-950",
      },
      theme,
    ),
  );
  expect(app.baobab).toBe(theme.baobab);
  expect(app.minerals).toEqual(
    [
      "cobalt",
      "tanzanite",
      "malachite",
      "gold",
      "terracotta",
      "sodalite",
      "copper",
    ].map((mineral) => theme[mineral]),
  );
});
