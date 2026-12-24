/** @jest-environment node */
import { cleanJpeg } from "@/lib/family/jpeg";

const text = (words: string) => [...words].map((c) => c.charCodeAt(0));
/** One part of a JPEG: its marker, its length, and what it holds. */
const part = (marker: number, ...content: number[]) => [
  0xff,
  marker,
  (content.length + 2) >> 8,
  (content.length + 2) & 255,
  ...content,
];
const START = [0xff, 0xd8];
const END = [0xff, 0xd9];
const frame = (width: number, height: number) =>
  part(
    0xc0,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    1,
    1,
    17,
    0,
  );
/** With an escaped 0xff and a restart marker, which are not its end. */
const PICTURE = [
  ...part(0xda, 1, 1, 0, 0, 63, 0),
  1,
  0xff,
  0,
  2,
  0xff,
  0xd0,
  3,
];

const clean = (...bytes: number[]) => cleanJpeg(new Uint8Array(bytes));
const says = (bytes: Uint8Array) => String.fromCharCode(...bytes);

it("keeps the picture and drops everything else a phone adds", () => {
  const colours = part(0xe2, ...text("ICC_PROFILE\0colours"));
  const found = clean(
    ...START,
    ...part(0xe1, ...text("Exif\0\0GPS 17.8 S")),
    ...part(0xe1, ...text("http://ns.adobe.com/xap/1.0/\0where")),
    ...part(0xe2, ...text("MPF\0another picture")),
    ...part(0xed, ...text("Photoshop place")),
    ...part(0xfe, ...text("a comment")),
    ...colours,
    ...frame(640, 480),
    ...PICTURE,
    ...END,
    ...text("a film after the end"),
  );
  expect(found).toMatchObject({ width: 640, height: 480 });
  expect([...(found?.bytes ?? [])]).toEqual([
    ...START,
    ...colours,
    ...frame(640, 480),
    ...PICTURE,
    ...END,
  ]);
  expect(says(found?.bytes ?? new Uint8Array())).not.toMatch(
    /GPS|where|place|comment|film/,
  );
});

it("refuses what isn't a whole picture", () => {
  expect(clean()).toBeNull();
  expect(clean(...text("<script>alert(1)</script>"))).toBeNull();
  expect(clean(0x89, ...text("PNG"))).toBeNull();
  // Only looks like one.
  expect(clean(...START, ...text("<html>"))).toBeNull();
  expect(clean(...START, ...END)).toBeNull();
  expect(clean(...START, ...frame(640, 480), ...END)).toBeNull();
  // Cut off, and a part that says it is longer than the file.
  expect(clean(...START, ...frame(640, 480), ...PICTURE)).toBeNull();
  expect(clean(...START, 0xff, 0xe1, 0xff, 0xff, 1, 2)).toBeNull();
});

it("refuses one that is far larger than any the app sends", () => {
  expect(clean(...START, ...frame(9000, 10), ...PICTURE, ...END)).toBeNull();
});
