/** @jest-environment node */
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { countdownText } from "@/lib/family-themes/countdown";
import { movementCss } from "@/lib/family-themes/movement-css";
import { readThemeZip } from "@/lib/family-themes/read-zip";
import { LIMITS } from "@/lib/family-themes/theme";
import { TooBigError, Zip } from "@/lib/family-themes/zip";

/** The start of a PNG: enough to read its type and size. */
function png(width = 100, height = 100) {
  const bytes = new Uint8Array(33);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x89504e47);
  view.setUint32(4, 0x0d0a1a0a);
  view.setUint32(8, 13);
  bytes.set(strToU8("IHDR"), 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const COLOURS = {
  night: "#0b1d2a",
  sky: ["#0b1d2a", "#31556b"],
  text: "#d5e6f0",
  highlight: "#ffd740",
};
const base = {
  name: "Rainy day",
  colours: COLOURS,
  layers: [{ picture: "tree.png", move: "sway" }],
};

type Files = Record<string, Uint8Array>;
const zip = (theme: unknown, files: Files = { "tree.png": png() }) =>
  zipSync({
    "theme.json": strToU8(
      typeof theme === "string" ? theme : JSON.stringify(theme),
    ),
    ...files,
  });

const problemsOf = (theme: unknown, files?: Files) => {
  const result = readThemeZip(zip(theme, files));
  return result.ok ? "" : result.problems.join("\n");
};

it("reads the sample theme that the guide offers", () => {
  const result = readThemeZip(
    new Uint8Array(readFileSync("public/help/sample-theme.zip")),
  );
  expect(result).toMatchObject({ ok: true, unused: [] });
  if (!result.ok) return;
  expect(result.theme.name).toBe("Firefly dusk");
  expect(result.pictures.length).toBeGreaterThan(8);
  expect(new Set(result.pictures.map(({ type }) => type))).toEqual(
    new Set(["image/webp"]),
  );
});

it("reads a zipped folder, and names the files it left out", () => {
  const result = readThemeZip(
    zipSync({
      "rain/theme.json": strToU8(JSON.stringify(base)),
      "rain/tree.png": png(),
      "rain/notes.txt": strToU8("hello"),
      "rain/.DS_Store": strToU8("x"),
      "__MACOSX/rain/._tree.png": strToU8("x"),
    }),
  );
  expect(result).toMatchObject({ ok: true, unused: ["rain/notes.txt"] });
});

it.each<[string, unknown, Files | undefined, RegExp]>([
  ["a comma too many", '{\n"name": "x",\n}', undefined, /Look near line 3/],
  ["a missing picture", base, {}, /"tree.png", but it isn't in the zip/],
  ["capitals", base, { "Tree.png": png() }, /Capital letters must match/],
  [
    "an SVG named as a PNG",
    base,
    { "tree.png": strToU8("<svg onload='alert(1)'/>") },
    /isn't a picture/,
  ],
  ["a huge picture", base, { "tree.png": png(9000, 10) }, /longest side/],
  [
    "a heavy file",
    base,
    { "tree.png": new Uint8Array(LIMITS.pictureBytes + 1) },
    /The most is 1.5 MB/,
  ],
  ["a word it doesn't know", { ...base, script: "x" }, undefined, /"script"/],
  [
    "an unknown movement",
    { ...base, layers: [{ picture: "tree.png", move: "constructor" }] },
    undefined,
    /doesn't exist. Ready-made ones: sway/,
  ],
  [
    "text where a number goes",
    { ...base, layers: [{ picture: "tree.png", at: ["0;}", 1] }] },
    undefined,
    /at must be a number/,
  ],
  [
    "a colour that isn't one",
    { ...base, colours: { ...COLOURS, night: "url(https://x.example)" } },
    undefined,
    /must be a colour like/,
  ],
  [
    "a pale night",
    { ...base, colours: { ...COLOURS, night: "#c0c0c0" } },
    undefined,
    /too light for the white clock/,
  ],
  [
    "flashing",
    {
      ...base,
      movements: {
        strobe: {
          seconds: 1,
          steps: [0, 20, 40, 60, 80, 100].map((at, i) => ({
            at,
            show: i % 2,
          })),
        },
      },
      layers: [{ picture: "tree.png", move: "strobe" }],
    },
    undefined,
    /flash more than 3 times a second/,
  ],
  [
    "too much movement",
    {
      ...base,
      layers: Array.from({ length: 13 }, () => ({
        picture: "tree.png",
        move: "sway",
      })),
    },
    undefined,
    /too much for a TV/,
  ],
  [
    "a date that doesn't exist",
    { ...base, countdown: { date: "02-31", to: "x", greeting: "y" } },
    undefined,
    /must be the month, then the day/,
  ],
  [
    "a time of day that doesn't exist",
    { ...base, layers: [{ picture: "tree.png", when: ["dusk", "teatime"] }] },
    undefined,
    /when must be a list of dawn, day, dusk, night/,
  ],
  [
    "a layer that never shows",
    { ...base, layers: [{ picture: "tree.png", when: [] }] },
    undefined,
    /when must be a list/,
  ],
  ["nothing but a list", [], undefined, /curly brackets/],
  ["null layers", { ...base, layers: [null] }, undefined, /Layer 1/],
])("refuses %s", (_, theme, files, expected) => {
  expect(problemsOf(theme, files)).toMatch(expected);
});

it("refuses what isn't a zip, or has no theme.json", () => {
  const problems = (bytes: Uint8Array) => {
    const result = readThemeZip(bytes);
    return result.ok ? [] : result.problems;
  };
  expect(problems(strToU8("hello"))[0]).toMatch(/isn't a zip/);
  expect(problems(new Uint8Array(0))[0]).toMatch(/isn't a zip/);
  expect(problems(zipSync({ "a.png": png() }))[0]).toMatch(/no theme.json/);
});

it("stops unpacking a picture that says it is small but isn't", () => {
  const bomb = zip(base, { "tree.png": new Uint8Array(200 * 1024 * 1024) });
  // Lie about the unpacked size in the zip's list of files.
  const view = new DataView(bomb.buffer, bomb.byteOffset);
  for (let at = bomb.length - 200; at < bomb.length - 4; at += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) continue;
    if (view.getUint32(at + 24, true) > 1e6) {
      view.setUint32(at + 24, 1000, true);
    }
  }
  expect(() => new Zip(bomb).read("tree.png", 5000)).toThrow(TooBigError);
  const result = readThemeZip(bomb);
  expect(result.ok ? "" : result.problems.join()).toMatch(/is too big/);
});

it("reads names with accents from a Mac, and small files kept as they are", () => {
  const theme = { ...base, layers: [{ picture: "f\u00e9e.png" }] };
  const result = readThemeZip(
    zipSync({
      "theme.json": strToU8(JSON.stringify(theme)),
      "fe\u0301e.png": [png(), { level: 0 }],
    }),
  );
  expect(result).toMatchObject({ ok: true, unused: [] });
});

it("builds movement only from checked numbers", () => {
  const theme = {
    ...base,
    movements: {
      hop: { seconds: 2, steps: [{ at: 0 }, { at: 100, x: 192, show: 0.5 }] },
    },
    layers: [{ picture: "tree.png", move: "hop" }],
  };
  const result = readThemeZip(zip(theme));
  if (!result.ok) throw new Error(result.problems.join());
  const { css, animation } = movementCss(result.theme);
  expect(css).toContain("@keyframes family-0 { 0% {");
  expect(css).toContain("translate(calc(var(--w) * 10), calc(var(--w) * 0))");
  expect(css).toContain("opacity: 0.5;");
  expect(animation(result.theme.layers[0])?.name).toBe("family-0");
});

it("counts the sleeps, year after year", () => {
  const day = { month: 8, day: 14, to: "the party", greeting: "Party!" };
  expect(countdownText(day, "2026-08-12")).toBe("2 sleeps to the party");
  expect(countdownText(day, "2026-08-13")).toBe("1 sleep to the party");
  expect(countdownText(day, "2026-08-14")).toBe("Party!");
  expect(countdownText(day, "2026-08-15")).toBe("364 sleeps to the party");
});
