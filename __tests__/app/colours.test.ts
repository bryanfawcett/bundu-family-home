import { readFileSync } from "node:fs";
import { contrast } from "@/lib/family-themes/contrast";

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
