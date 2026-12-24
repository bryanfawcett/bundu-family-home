import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LIGHTS } from "../../../lib/signage/daylight.ts";
import { themePicture, type PaintedTheme } from "../../../lib/theme-light.ts";

const SCENES: [PaintedTheme, string][] = [
  ["african-christmas", "savanna-scene.tsx"],
  ["new-year", "falls-scene.tsx"],
  ["northern-christmas", "snow-scene.tsx"],
];

/** The scenes leave these out in these lights, so nobody painted them. */
const NEVER_SHOWN = [
  "/themes/african-christmas/day/rays.webp",
  "/themes/african-christmas/night/rays.webp",
  "/themes/new-year/dawn/moonbow.webp",
  "/themes/new-year/dusk/moonbow.webp",
];

// A name with a mistake would only show as a crash on the TV.
test("every picture in a scene exists in every light", () => {
  for (const [theme, file] of SCENES) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    const names = [...source.matchAll(/name(?:=|: )"([^"]+)"/g)];
    assert.ok(names.length > 10, file);
    for (const [, name] of names) {
      for (const light of LIGHTS) {
        const address = themePicture(theme, light, name);
        if (NEVER_SHOWN.includes(address)) continue;
        const path = `../../../public${address}`;
        assert.ok(existsSync(new URL(path, import.meta.url)), path);
      }
    }
  }
});
