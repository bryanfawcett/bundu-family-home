/** Longer than any phone makes after the app has shrunk a photo. */
const MAX_SIDE = 4096;

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
/** Start of frame, which holds the size. The gaps mean other things. */
const isFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

const startsWith = (bytes: Uint8Array, text: string) =>
  [...text].every((letter, i) => bytes[i] === letter.charCodeAt(0));

/**
 * What a picture needs to look right. Everything else that a camera or an app
 * adds goes: the place, the time, the phone's model, a small copy, comments.
 */
function isNeeded(marker: number, content: Uint8Array): boolean {
  if (marker === 0xe0) return startsWith(content, "JFIF\0");
  if (marker === 0xe2) return startsWith(content, "ICC_PROFILE\0");
  if (marker === 0xee) return startsWith(content, "Adobe");
  return !(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe;
}

/**
 * The same JPEG with nothing in it but the picture, or null when it isn't one.
 * It reads the file itself, so a wrong name or type fools nobody.
 */
export function cleanJpeg(
  bytes: Uint8Array,
): { bytes: Uint8Array; width: number; height: number } | null {
  if (bytes[0] !== 0xff || bytes[1] !== SOI) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let size: { width: number; height: number } | null = null;
  let hasPicture = false;
  let at = 2;
  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    // Any number of these may stand before a marker.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === EOI) {
      if (!size || !hasPicture) return null;
      // Whatever follows the end is not part of the picture.
      kept.push(bytes.subarray(at, at + 2));
      return { bytes: join(kept), ...size };
    }
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    let end = at + 2 + length;
    if (!(length >= 2) || end > bytes.length) return null;
    if (isFrame(marker)) {
      const height = (bytes[at + 5] << 8) | bytes[at + 6];
      const width = (bytes[at + 7] << 8) | bytes[at + 8];
      if (length < 8 || !width || !height) return null;
      if (Math.max(width, height) > MAX_SIDE) return null;
      size = { width, height };
    }
    if (marker === SOS) {
      if (!size) return null;
      hasPicture = true;
      // The picture itself runs on until a marker that isn't part of it.
      while (
        end + 1 < bytes.length &&
        (bytes[end] !== 0xff ||
          bytes[end + 1] === 0 ||
          (bytes[end + 1] >= 0xd0 && bytes[end + 1] <= 0xd7))
      ) {
        end += 1;
      }
    }
    if (isNeeded(marker, bytes.subarray(at + 4, at + 2 + length))) {
      kept.push(bytes.subarray(at, end));
    }
    at = end;
  }
  return null;
}

function join(parts: Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(
    parts.reduce((sum, { length }) => sum + length, 0),
  );
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
