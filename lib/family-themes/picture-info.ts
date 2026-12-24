export interface PictureInfo {
  type: "image/png" | "image/jpeg" | "image/webp";
  width: number;
  height: number;
}

const text = (bytes: Uint8Array, from: number, length: number) =>
  String.fromCharCode(...bytes.subarray(from, from + length));

function webpSize(bytes: Uint8Array, view: DataView): [number, number] | null {
  switch (text(bytes, 12, 4)) {
    case "VP8 ":
      return [
        view.getUint16(26, true) & 0x3fff,
        view.getUint16(28, true) & 0x3fff,
      ];
    case "VP8L": {
      const bits = view.getUint32(21, true);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
    case "VP8X":
      return [
        (view.getUint32(24, true) & 0xffffff) + 1,
        (view.getUint32(26, true) >>> 8) + 1,
      ];
    default:
      return null;
  }
}

/** Walks a JPEG's segments to the one that holds the size. */
function jpegSize(view: DataView): [number, number] | null {
  let at = 2;
  while (view.getUint8(at) === 0xff) {
    const marker = view.getUint8(at + 1);
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return [view.getUint16(at + 7), view.getUint16(at + 5)];
    at += marker === 0xff ? 1 : 2 + view.getUint16(at + 2);
  }
  return null;
}

/**
 * What a picture really is, read from its first bytes and never from its name.
 * Null for anything else, SVG included, because an SVG can hold code.
 */
export function pictureInfo(bytes: Uint8Array): PictureInfo | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    let type: PictureInfo["type"];
    let size: [number, number] | null;
    if (view.getUint32(0) === 0x89504e47 && text(bytes, 12, 4) === "IHDR") {
      type = "image/png";
      size = [view.getUint32(16), view.getUint32(20)];
    } else if (view.getUint16(0) === 0xffd8) {
      type = "image/jpeg";
      size = jpegSize(view);
    } else if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 4) === "WEBP") {
      type = "image/webp";
      size = webpSize(bytes, view);
    } else {
      return null;
    }
    if (!size || size[0] < 1 || size[1] < 1) return null;
    return { type, width: size[0], height: size[1] };
  } catch {
    // It ends before its size.
    return null;
  }
}
