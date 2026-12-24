import { Inflate } from "fflate";

export class ZipError extends Error {
  override name = "ZipError";
}

/** Thrown for a file that unpacks to more than it may. */
export class TooBigError extends Error {
  override name = "TooBigError";
}

interface Entry {
  method: number;
  /** What the zip says the file unpacks to. It may not be true. */
  size: number;
  packed: Uint8Array;
}

/** Unpacked in steps this small, so that one step can't use up the memory. */
const STEP = 8 * 1024;

const STORED = 0;
const DEFLATED = 8;

/**
 * The files in a zip. Libraries trust the sizes written in it, so a small
 * file could unpack into gigabytes. This one stops at the limit it is given.
 */
export class Zip {
  private readonly entries = new Map<string, Entry>();

  constructor(bytes: Uint8Array) {
    try {
      this.readDirectory(bytes);
    } catch (error) {
      // A number pointed outside the file.
      throw new ZipError("Not a zip, or damaged", { cause: error });
    }
  }

  private readDirectory(bytes: Uint8Array) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    // The list of files is at the end, before a comment of up to 64 KB.
    let end = bytes.length - 22;
    while (view.getUint32(end, true) !== 0x06054b50) end -= 1;
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    for (let i = 0; i < count; i += 1) {
      if (view.getUint32(at, true) !== 0x02014b50) throw new RangeError();
      const locked = (view.getUint16(at + 8, true) & 1) === 1;
      const packedSize = view.getUint32(at + 20, true);
      const nameLength = view.getUint16(at + 28, true);
      const start = view.getUint32(at + 42, true);
      const name = new TextDecoder().decode(
        bytes.subarray(at + 46, at + 46 + nameLength),
      );
      // The file itself comes after its own copy of the name.
      const from =
        start +
        30 +
        view.getUint16(start + 26, true) +
        view.getUint16(start + 28, true);
      if (from + packedSize > bytes.length) throw new RangeError();
      // A Mac writes an accent as a separate letter, and an editor doesn't.
      this.entries.set(name.normalize("NFC"), {
        method: locked ? -1 : view.getUint16(at + 10, true),
        size: view.getUint32(at + 24, true),
        packed: bytes.subarray(from, from + packedSize),
      });
      at +=
        46 +
        nameLength +
        view.getUint16(at + 30, true) +
        view.getUint16(at + 32, true);
    }
  }

  get names(): string[] {
    return [...this.entries.keys()];
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  /** Unpacks one file, or throws TooBigError once it passes the limit. */
  read(name: string, limit: number): Uint8Array {
    const entry = this.entries.get(name);
    if (!entry) throw new ZipError(`No ${name}`);
    const { method, size, packed } = entry;
    if (size > limit) throw new TooBigError();
    if (method === STORED) {
      if (packed.length > limit) throw new TooBigError();
      return packed.slice();
    }
    if (method !== DEFLATED) throw new ZipError(`Can't unpack ${name}`);

    const chunks: Uint8Array[] = [];
    let length = 0;
    const inflate = new Inflate((chunk) => {
      length += chunk.length;
      if (length > limit) throw new TooBigError();
      chunks.push(chunk);
    });
    try {
      for (let at = 0; at < packed.length; at += STEP) {
        const next = at + STEP;
        inflate.push(packed.subarray(at, next), next >= packed.length);
      }
    } catch (error) {
      if (error instanceof TooBigError) throw error;
      throw new ZipError(`Can't unpack ${name}`, { cause: error });
    }
    const whole = new Uint8Array(length);
    let at = 0;
    for (const chunk of chunks) {
      whole.set(chunk, at);
      at += chunk.length;
    }
    return whole;
  }
}
