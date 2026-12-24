import { LIGHTS, type Light } from "../signage/daylight";
import { contrast } from "./contrast";
import { pictureInfo, type PictureInfo } from "./picture-info";
import {
  findMovement,
  LIMITS,
  MOVEMENTS,
  PAINTING,
  type Countdown,
  type FamilyTheme,
  type Layer,
  type Movement,
  type Pivot,
  type Step,
} from "./theme";
import { TooBigError, Zip } from "./zip";

export interface ThemePicture {
  type: PictureInfo["type"];
  bytes: Uint8Array;
}

export type ZipResult =
  | {
      ok: true;
      theme: FamilyTheme;
      /** In the order that the layers' numbers refer to. */
      pictures: ThemePicture[];
      /** Files that no layer asks for. They are not saved. */
      unused: string[];
    }
  | { ok: false; problems: string[] };

type Fields = Record<string, unknown>;

/** Enough to fix in one go; more would only hide the first. */
const MAX_PROBLEMS = 10;
const HEX = /^#[0-9a-f]{6}$/i;

/** Checks the values in theme.json and says what is wrong in plain words. */
class Checker {
  readonly problems: string[] = [];

  say(problem: string) {
    if (!this.problems.includes(problem)) this.problems.push(problem);
  }

  fields(value: unknown, where: string, known: string[]): Fields {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      this.say(`${where} must be a group in curly brackets: { }.`);
      return {};
    }
    for (const key of Object.keys(value)) {
      if (!known.includes(key)) {
        this.say(
          `${where} has "${key.slice(0, 40)}", which isn't something a theme can set. It can set: ${known.join(", ")}.`,
        );
      }
    }
    return value as Fields;
  }

  list(value: unknown, where: string, max: number): unknown[] {
    if (!Array.isArray(value)) {
      this.say(`${where} must be a list in square brackets: [ ].`);
      return [];
    }
    if (value.length > max) {
      this.say(`${where} has ${value.length} entries. The most is ${max}.`);
      return [];
    }
    return value;
  }

  number(value: unknown, where: string, min: number, max: number): number {
    if (typeof value === "number" && value >= min && value <= max) return value;
    this.say(`${where} must be a number from ${min} to ${max}.`);
    return min;
  }

  whole(value: unknown, where: string, min: number, max: number): number {
    if (Number.isInteger(value)) return this.number(value, where, min, max);
    this.say(`${where} must be a whole number from ${min} to ${max}.`);
    return min;
  }

  pair(
    value: unknown,
    where: string,
    min: number,
    max: number,
  ): [number, number] {
    if (Array.isArray(value) && value.length === 2) {
      return [
        this.number(value[0], where, min, max),
        this.number(value[1], where, min, max),
      ];
    }
    this.say(`${where} must be two numbers, like [960, 540].`);
    return [min, min];
  }

  words(value: unknown, where: string, max: number): string {
    const words =
      typeof value === "string" ? value.trim().normalize("NFC") : "";
    if (words && words.length <= max) return words;
    this.say(`${where} must be words in quotes, up to ${max} letters.`);
    return "";
  }

  yes(value: unknown, where: string): boolean | undefined {
    if (value === undefined || typeof value === "boolean") return value;
    this.say(`${where} must be true or false, without quotes.`);
    return undefined;
  }

  colour(value: unknown, where: string): string {
    if (typeof value === "string" && HEX.test(value)) return value;
    this.say(`${where} must be a colour like "#1a0033".`);
    return "";
  }
}

function readColours(check: Checker, raw: unknown): FamilyTheme["colours"] {
  const fields = check.fields(raw, "colours", [
    "night",
    "sky",
    "text",
    "highlight",
  ]);
  const night = check.colour(fields.night, "colours: night");
  const text = check.colour(fields.text, "colours: text");
  const highlight = check.colour(fields.highlight, "colours: highlight");
  const sky = check
    .list(fields.sky, "colours: sky", 6)
    .map((colour) => check.colour(colour, "Each colour of the sky"));
  if (sky.length === 0) check.say("colours: sky needs at least one colour.");

  // The clock is white and the date is 70% white. Both sit on the night colour.
  if (
    night &&
    (contrast("#ffffff", night) < 7 || contrast("#ffffff", night, 0.7) < 4.5)
  ) {
    check.say(
      "The night colour is too light for the white clock to read well on it. Choose a darker one.",
    );
  } else if (night) {
    if (text && contrast(text, night) < 7) {
      check.say(
        "The text colour is hard to read on the night colour. Choose a lighter one.",
      );
    }
    if (highlight && contrast(highlight, night) < 4.5) {
      check.say(
        "The highlight colour is hard to read on the night colour. Choose a lighter one.",
      );
    }
  }
  return { night, sky, text, highlight };
}

function readStep(check: Checker, raw: unknown, where: string): Step {
  const fields = check.fields(raw, where, [
    "at",
    "x",
    "y",
    "turn",
    "lean",
    "scale",
    "show",
  ]);
  const step: Step = { at: check.number(fields.at, `${where}: at`, 0, 100) };
  const ranges = {
    x: [-6000, 6000],
    y: [-6000, 6000],
    turn: [-3600, 3600],
    lean: [-60, 60],
    scale: [0, 5],
    show: [0, 1],
  } as const;
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    if (fields[key] !== undefined) {
      const [min, max] = ranges[key];
      step[key] = check.number(fields[key], `${where}: ${key}`, min, max);
    }
  }
  return step;
}

function readMovements(check: Checker, raw: unknown): FamilyTheme["movements"] {
  if (raw === undefined) return {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    check.say("movements must be a group in curly brackets: { }.");
    return {};
  }
  const entries = Object.entries(raw);
  if (entries.length > LIMITS.movements) {
    check.say(
      `movements has ${entries.length} entries. The most is ${LIMITS.movements}.`,
    );
    return {};
  }
  const movements: FamilyTheme["movements"] = {};
  for (const [name, value] of entries) {
    const where = `The movement "${name.slice(0, 40)}"`;
    if (
      !/^[a-z][a-z0-9-]{0,39}$/i.test(name) ||
      Object.hasOwn(MOVEMENTS, name)
    ) {
      check.say(
        `${where} needs another name: letters, numbers and dashes, and not the name of a ready-made one.`,
      );
      continue;
    }
    const fields = check.fields(value, where, [
      "seconds",
      "back",
      "steady",
      "pivot",
      "steps",
    ]);
    const steps = check
      .list(fields.steps, `${where}: steps`, LIMITS.steps)
      .map((step, i) => readStep(check, step, `${where}, step ${i + 1}`));
    if (steps.length < 2) check.say(`${where} needs at least two steps.`);
    if (steps.some((step, i) => i > 0 && step.at <= steps[i - 1].at)) {
      check.say(`${where}: "at" must go up from one step to the next.`);
    }
    const { pivot } = fields;
    if (
      pivot !== undefined &&
      pivot !== "top" &&
      pivot !== "middle" &&
      pivot !== "bottom"
    ) {
      check.say(`${where}: pivot must be "top", "middle" or "bottom".`);
    }
    movements[name] = {
      seconds: check.number(fields.seconds, `${where}: seconds`, 1, 600),
      back: check.yes(fields.back, `${where}: back`),
      steady: check.yes(fields.steady, `${where}: steady`),
      pivot: pivot as Pivot | undefined,
      steps,
    };
  }
  return movements;
}

/** How often a movement makes its layer lighter or darker, each second. */
function lightChanges({ steps }: Movement, seconds: number): number {
  const levels = steps
    .filter((step) => step.show !== undefined)
    .map((step) => step.show);
  const changes = levels.filter((level, i) => i > 0 && level !== levels[i - 1]);
  return changes.length / seconds;
}

function readLayers(
  check: Checker,
  raw: unknown,
  movements: FamilyTheme["movements"],
): { layers: Layer[]; names: string[] } {
  const names: string[] = [];
  let pieces = 0;
  let moving = 0;
  const layers = check
    .list(raw, "layers", LIMITS.layers)
    .map((value, i): Layer => {
      const name = (value as Fields | null)?.picture;
      const where =
        typeof name === "string"
          ? `Layer ${i + 1} (${name.slice(0, 60)})`
          : `Layer ${i + 1}`;
      const fields = check.fields(value, where, [
        "picture",
        "at",
        "size",
        "move",
        "seconds",
        "offset",
        "drawings",
        "beat",
        "copies",
        "spread",
        "when",
      ]);
      const picture = check.words(fields.picture, `${where}: picture`, 100);
      if (picture && !names.includes(picture)) names.push(picture);
      const layer: Layer = {
        picture: names.indexOf(picture),
        at: check.pair(fields.at ?? [0, 0], `${where}: at`, -6000, 6000),
        size: check.pair(
          fields.size ?? [PAINTING.width, PAINTING.height],
          `${where}: size`,
          1,
          PAINTING.width * 2,
        ),
      };

      if (fields.move !== undefined) {
        const move = typeof fields.move === "string" ? fields.move : "";
        const movement = findMovement(movements, move);
        if (!movement) {
          check.say(
            `${where} moves like "${move.slice(0, 40)}", which doesn't exist. Ready-made ones: ${Object.keys(MOVEMENTS).join(", ")}.`,
          );
        } else {
          layer.move = move;
          if (fields.seconds !== undefined) {
            layer.seconds = check.number(
              fields.seconds,
              `${where}: seconds`,
              1,
              600,
            );
          }
          const seconds = layer.seconds ?? movement.seconds;
          if (lightChanges(movement, seconds) > LIMITS.lightChangesPerSecond) {
            check.say(
              `${where} would flash more than ${LIMITS.lightChangesPerSecond} times a second, which can make some people ill. Give it more seconds or fewer steps.`,
            );
          }
        }
      } else if (fields.seconds !== undefined || fields.offset !== undefined) {
        check.say(`${where} has a time but no "move".`);
      }
      if (fields.offset !== undefined) {
        layer.offset = check.number(fields.offset, `${where}: offset`, 0, 600);
      }

      if (fields.drawings !== undefined) {
        layer.drawings = check.whole(
          fields.drawings,
          `${where}: drawings`,
          2,
          40,
        );
        layer.beat = check.number(fields.beat ?? 1, `${where}: beat`, 0.5, 60);
      } else if (fields.beat !== undefined) {
        check.say(`${where} has a "beat" but no "drawings".`);
      }

      if (fields.copies !== undefined) {
        layer.copies = check.whole(fields.copies, `${where}: copies`, 1, 100);
        layer.spread = check.pair(
          fields.spread ?? [PAINTING.width, PAINTING.height],
          `${where}: spread`,
          0,
          PAINTING.width * 2,
        );
      } else if (fields.spread !== undefined) {
        check.say(`${where} has a "spread" but no "copies".`);
      }

      if (fields.when !== undefined) {
        layer.when = check
          .list(fields.when, `${where}: when`, LIGHTS.length)
          .filter((light): light is Light => LIGHTS.some((l) => l === light));
        if (
          layer.when.length !== (fields.when as unknown[]).length ||
          !layer.when.length
        ) {
          check.say(
            `${where}: when must be a list of ${LIGHTS.join(", ")}, like ["dusk", "night"].`,
          );
        }
      }

      const copies = layer.copies ?? 1;
      pieces += copies;
      if (layer.move || layer.drawings) {
        moving +=
          (layer.size[0] * layer.size[1] * copies * (layer.drawings ?? 1)) /
          (PAINTING.width * PAINTING.height);
      }
      return layer;
    });

  if (pieces > LIMITS.pieces) {
    check.say(
      `The layers and their copies make ${pieces} pieces. The most is ${LIMITS.pieces}.`,
    );
  }
  if (moving > LIMITS.movingScreens) {
    check.say(
      `The moving layers would fill the screen ${Math.ceil(moving)} times over, which is too much for a TV. The most is ${LIMITS.movingScreens}. Make them smaller, or keep some still.`,
    );
  }
  if (names.length > LIMITS.pictures) {
    check.say(
      `The theme uses ${names.length} pictures. The most is ${LIMITS.pictures}.`,
    );
  }
  return { layers, names };
}

function readCountdown(check: Checker, raw: unknown): Countdown | undefined {
  if (raw === undefined) return undefined;
  const fields = check.fields(raw, "countdown", ["date", "to", "greeting"]);
  const [, month, day] = /^(\d\d)-(\d\d)$/.exec(String(fields.date)) ?? [];
  const date = new Date(Date.UTC(2024, Number(month) - 1, Number(day)));
  if (!month || date.getUTCMonth() !== Number(month) - 1 || day === "00") {
    check.say(
      'countdown: date must be the month, then the day, like "12-25" for 25 December.',
    );
  }
  return {
    month: Number(month),
    day: Number(day),
    to: check.words(fields.to, "countdown: to", 30),
    greeting: check.words(fields.greeting, "countdown: greeting", 40),
  };
}

function parseManifest(text: string): { value: unknown } | { problem: string } {
  try {
    // Some editors start the file with an invisible mark.
    return { value: JSON.parse(text.replace(/^\uFEFF/, "")) };
  } catch (error) {
    const at = /position (\d+)/.exec(String(error))?.[1];
    const line = at && text.slice(0, Number(at)).split("\n").length;
    return {
      problem: `theme.json can't be read${line ? `. Look near line ${line}` : ""}. The usual cause is a missing comma, a comma after the last entry, or curly quotes.`,
    };
  }
}

/** Files that computers add to a zip by themselves. */
const isClutter = (path: string) =>
  path.endsWith("/") ||
  path
    .split("/")
    .some(
      (part) =>
        part.startsWith(".") || part === "__MACOSX" || part === "Thumbs.db",
    );

const megabytes = (bytes: number) =>
  `${(bytes / 1024 / 1024).toFixed(1).replace(".0", "")} MB`;

const fail = (...problems: string[]): ZipResult => ({
  ok: false,
  problems: problems.slice(0, MAX_PROBLEMS),
});

/** Opens an uploaded zip. Nothing is saved unless all of it is right. */
export function readThemeZip(bytes: Uint8Array): ZipResult {
  if (bytes.length > LIMITS.zipBytes) {
    return fail(
      `The zip is ${megabytes(bytes.length)}. The most is ${megabytes(LIMITS.zipBytes)}.`,
    );
  }
  let zip: Zip;
  try {
    zip = new Zip(bytes);
  } catch {
    return fail("That file isn't a zip, or it is damaged. Make the zip again.");
  }

  const files = zip.names.filter((path) => !isClutter(path));
  const manifestPath = files
    .filter((path) => path === "theme.json" || path.endsWith("/theme.json"))
    .sort((a, b) => a.length - b.length)[0];
  if (!manifestPath) {
    return fail(
      "There is no theme.json in the zip. The name must be exactly that, in small letters.",
    );
  }
  // Zipping a folder puts everything inside it, so look beside theme.json.
  const folder = manifestPath.slice(0, -"theme.json".length);

  let manifest: ReturnType<typeof parseManifest>;
  try {
    const text = zip.read(manifestPath, LIMITS.manifestBytes);
    manifest = parseManifest(new TextDecoder().decode(text));
  } catch (error) {
    return fail(
      error instanceof TooBigError
        ? "theme.json is too long. The most is 64 KB."
        : "theme.json can't be unpacked. Make the zip again, without a password.",
    );
  }
  if ("problem" in manifest) return fail(manifest.problem);

  const check = new Checker();
  const fields = check.fields(manifest.value, "theme.json", [
    "name",
    "colours",
    "layers",
    "movements",
    "countdown",
  ]);
  const movements = readMovements(check, fields.movements);
  const { layers, names } = readLayers(check, fields.layers, movements);
  const theme: FamilyTheme = {
    name: check.words(fields.name, "name", 30),
    colours: readColours(check, fields.colours),
    layers,
    movements,
    countdown: readCountdown(check, fields.countdown),
  };
  const pictures = readPictures(check, zip, folder, names);

  if (check.problems.length > 0) return fail(...check.problems);
  const used = new Set([manifestPath, ...names.map((name) => folder + name)]);
  return {
    ok: true,
    theme,
    pictures,
    unused: files.filter((path) => !used.has(path)),
  };
}

function readPictures(
  check: Checker,
  zip: Zip,
  folder: string,
  names: string[],
): ThemePicture[] {
  const pictures: ThemePicture[] = [];
  let pixels = 0;
  for (const name of names.slice(0, LIMITS.pictures)) {
    const path = folder + name;
    if (!zip.has(path)) {
      const sameName = zip.names.find(
        (other) => other.toLowerCase() === path.toLowerCase(),
      );
      check.say(
        sameName
          ? `theme.json asks for "${name}", but the zip has "${sameName.slice(folder.length)}". Capital letters must match.`
          : `theme.json asks for the picture "${name}", but it isn't in the zip.`,
      );
      continue;
    }

    let bytes: Uint8Array;
    try {
      bytes = zip.read(path, LIMITS.pictureBytes);
    } catch (error) {
      check.say(
        error instanceof TooBigError
          ? `"${name}" is too big. The most is ${megabytes(LIMITS.pictureBytes)}. Make it smaller, or save it as WebP.`
          : `"${name}" can't be unpacked. Make the zip again, without a password.`,
      );
      continue;
    }

    const info = pictureInfo(bytes);
    if (!info) {
      check.say(
        `"${name}" isn't a picture that a theme can use. Save it as PNG, JPEG or WebP.`,
      );
      continue;
    }
    if (Math.max(info.width, info.height) > LIMITS.pictureSide) {
      check.say(
        `"${name}" is ${info.width} by ${info.height} pixels. The longest side can be ${LIMITS.pictureSide}.`,
      );
    }
    pixels += info.width * info.height;
    pictures.push({ type: info.type, bytes });
  }
  if (pixels > LIMITS.pixels) {
    check.say(
      `Together the pictures are ${Math.ceil(pixels / 1e6)} million pixels, which is too much for a TV. The most is ${LIMITS.pixels / 1e6} million. Make the biggest ones smaller.`,
    );
  }
  return pictures;
}
