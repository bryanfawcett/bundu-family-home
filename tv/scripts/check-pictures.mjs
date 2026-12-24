/**
 * Stops a release whose app doesn't carry the pictures in assets/.
 *   node scripts/check-pictures.mjs <path to the .aab or .ipa>
 * An .ipa needs a Mac, which has the tool that unpacks Apple's picture files.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { inflateSync } from "node:zlib";

const assets = path.resolve(import.meta.dirname, "../assets");
/** Average difference per colour, from 0 to 255. Compression alone stays under 1. */
const ALLOWED = 2;

/** Reads the 8-bit RGB and RGBA pictures that this project draws. */
function readPng(png) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[png[25]];
  if (png[24] !== 8 || !channels || png[28] !== 0) {
    throw new Error("This picture isn't a plain 8-bit RGB or RGBA PNG");
  }
  const parts = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") {
      parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    }
  }
  const data = inflateSync(Buffer.concat(parts));
  const line = width * channels;
  const raw = Buffer.alloc(line * height);
  for (let y = 0; y < height; y++) {
    const filter = data[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const to = y * line + x;
      const left = x >= channels ? raw[to - channels] : 0;
      const up = y > 0 ? raw[to - line] : 0;
      const corner = x >= channels && y > 0 ? raw[to - line - channels] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      if (filter === 2) guess = up;
      if (filter === 3) guess = (left + up) >> 1;
      if (filter === 4) {
        const near = [left, up, corner];
        const away = near.map((value) => Math.abs(left + up - corner - value));
        guess = near[away.indexOf(Math.min(...away))];
      }
      raw[to] = data[y * (line + 1) + 1 + x] + guess;
    }
  }
  const pixels = Buffer.alloc(width * height * 4, 255);
  for (let i = 0; i < width * height; i++) {
    raw.copy(pixels, i * 4, i * channels, (i + 1) * channels);
  }
  return { width, height, pixels };
}

const asset = (name) => readPng(readFileSync(path.join(assets, name)));

/** The front layer laid over the back one, as the TV's home screen shows them. */
function layered(size) {
  const back = asset(`apple-tv/back-${size}.png`);
  const front = asset(`apple-tv/front-${size}.png`);
  for (let i = 0; i < back.pixels.length; i += 4) {
    const alpha = front.pixels[i + 3] / 255;
    for (let c = i; c < i + 3; c++) {
      back.pixels[c] = front.pixels[c] * alpha + back.pixels[c] * (1 - alpha);
    }
  }
  return back;
}

function difference(a, b) {
  if (a.width !== b.width || a.height !== b.height) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.pixels.length; i++) {
    if (i % 4 !== 3) sum += Math.abs(a.pixels[i] - b.pixels[i]);
  }
  return sum / (a.width * a.height * 3);
}

const unpack = (app, name) =>
  execFileSync("unzip", ["-p", app, name], { maxBuffer: 2 ** 28 });

/** Half the size, with every see-through point laid over black. */
function halved({ width, height, pixels }) {
  const half = { width: width / 2, height: height / 2 };
  const small = Buffer.alloc(half.width * half.height * 4);
  for (let i = 0; i < small.length; i++) {
    const at = i >> 2;
    const x = (at % half.width) * 2;
    const y = Math.floor(at / half.width) * 2;
    let sum = 0;
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const from = ((y + dy) * width + x + dx) * 4;
      sum += (pixels[from + (i % 4)] * pixels[from + 3]) / 255;
    }
    small[i] = sum / 4;
  }
  return { ...half, pixels: small };
}

function overBlack({ width, height, pixels }) {
  return {
    width,
    height,
    pixels: pixels.map((value, i) => (value * pixels[i | 3]) / 255),
  };
}

/** TVs show the banner on the home screen, and the icon in lists of apps. */
function android(app) {
  const banner = readPng(unpack(app, "base/res/drawable/tv_banner.png"));
  // Expo names these files WebP, but they are PNG.
  const layer = (name) =>
    readPng(unpack(app, `base/res/mipmap-xxxhdpi*/ic_launcher_${name}.webp`));
  return [
    ["banner", banner, asset("banner.png")],
    [
      "front of the icon",
      overBlack(layer("foreground")),
      halved(asset("android/icon-front.png")),
    ],
    [
      "back of the icon",
      overBlack(layer("background")),
      halved(asset("android/icon-back.png")),
    ],
  ];
}

/** The finished icon in each size, from Apple's catalogue of pictures. */
function appleTvIcons(app) {
  const catalogue = unpack(app, "Payload/*.app/Assets.car");
  const folder = mkdtempSync(path.join(tmpdir(), "pictures-"));
  const icons = [];
  for (let at = 0; (at = catalogue.indexOf("ISTC", at)) >= 0; at += 4) {
    const name = catalogue.toString("latin1", at + 40, at + 168);
    if (!name.startsWith("ZZZZFlattenedImage")) continue;
    const width = catalogue.readUInt32LE(at + 12);
    const height = catalogue.readUInt32LE(at + 16);
    const start = at + 184 + catalogue.readUInt32LE(at + 168);
    const end = start + catalogue.readUInt32LE(at + 180);
    const strips = [];
    let next = start;
    while ((next = catalogue.indexOf("KCBC", next)) >= 0 && next < end) {
      const size = catalogue.readUInt32LE(next + 16);
      const packed = path.join(folder, "packed");
      const open = path.join(folder, "open");
      writeFileSync(packed, catalogue.subarray(next + 20, next + 20 + size));
      execFileSync("compression_tool", [
        ...["-decode", "-a", "lzfse"],
        ...["-i", packed, "-o", open],
      ]);
      strips.push(readFileSync(open));
      next += 20 + size;
    }
    const stored = Buffer.concat(strips);
    const row = stored.length / height;
    const pixels = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const from = y * row + x * 4;
        const to = (y * width + x) * 4;
        // Apple stores blue first.
        pixels[to] = stored[from + 2];
        pixels[to + 1] = stored[from + 1];
        pixels[to + 2] = stored[from];
      }
    }
    icons.push({ width, height, pixels });
  }
  return icons;
}

function appleTv(app) {
  const icons = appleTvIcons(app);
  return ["400x240", "800x480", "1280x768"].map((size) => {
    const icon = icons.find(({ width }) => width === Number.parseInt(size, 10));
    if (!icon) throw new Error(`The app has no ${size} icon`);
    return [`${size} icon`, icon, layered(size)];
  });
}

const app = process.argv[2];
let wrong = false;
for (const [what, inApp, expected] of app.endsWith(".ipa")
  ? appleTv(app)
  : android(app)) {
  const off = difference(inApp, expected);
  wrong ||= off > ALLOWED;
  console.log(
    `${off > ALLOWED ? "WRONG" : "right"}: ${what}, ${off.toFixed(2)} from assets/`,
  );
}
if (wrong) process.exit(1);
