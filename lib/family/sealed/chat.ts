import type { FamilyMessage, FamilyRoomView } from "../messages";
import {
  looksSealed,
  type DeviceKind,
  type DeviceName,
  type DeviceNews,
  type FamilyDevice,
  type NewChange,
} from "./protocol";
import type * as Seal from "./wasm/family_seal";

/** What a device keeps between visits. The state holds its secret keys. */
export interface SavedDevice extends DeviceName {
  state: Uint8Array;
  group: string | null;
  /** A change the server hasn't answered for. It is sent again. */
  sent: NewChange | null;
  /** What it asked to be let in with. */
  keyPackage: Uint8Array | null;
}

/**
 * A message opens only once, so its text is kept here. `id` and `at` are
 * known once it has come back from the server.
 */
export interface OpenedMessage {
  text: string | null;
  id?: string;
  at?: string;
}

export interface SealStore {
  device(): Promise<SavedDevice | undefined>;
  opened(): Promise<Map<string, OpenedMessage>>;
  /** All of it or none of it: a text and the key it used up go together. */
  save(
    device: SavedDevice,
    opened: Map<string, OpenedMessage>,
    gone?: string[],
  ): Promise<void>;
  /** Leaves the texts. */
  forgetDevice(): Promise<void>;
  forgetAll(): Promise<void>;
}

export interface SealServer {
  look(device: string, since: number): Promise<DeviceNews>;
  ask(device: string, kind: DeviceKind, keyPackage: string): Promise<void>;
  start(
    device: string,
    kind: DeviceKind,
    group: string,
    instead: string | null,
  ): Promise<string>;
  change(change: NewChange): Promise<boolean>;
}

export interface SealKit {
  seal: Pick<typeof Seal, "SealDevice" | "codeOf" | "epochOf" | "ownerOf">;
  store: SealStore;
  server: SealServer;
  kind: DeviceKind;
  newId(): string;
  /** A short name for a sealed text. */
  digest(text: string): Promise<string>;
  /** Runs one at a time, over all of this browser's tabs. */
  alone<T>(run: () => Promise<T>): Promise<T>;
}

export interface AskingDevice extends FamilyDevice {
  code: string;
}

/** How this device stands with the sealed chat. */
export interface SealStatus {
  me: DeviceName;
  isIn: boolean;
  /** A parent took it out. */
  isOut: boolean;
  /** The family's group exists. */
  isStarted: boolean;
  /** Shown here, and on the parent's device that lets this one in. */
  code: string | null;
  /** The same on every device that is in. */
  familyCode: string | null;
  /** For a parent. */
  asking: AskingDevice[];
  devices: FamilyDevice[];
}

const LOCKED =
  "This message can't be opened on this device. It is from before the device was let in, or it was changed on the way.";
const NOT_IN = "A locked message. A parent has to let this device in first.";
/** How often a change is tried when another device keeps being first. */
const TRIES = 4;

export const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
};
export const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

const nameOf = ({ person, device }: DeviceName) => `${person}/${device}`;
const codeOfError = (error: unknown) =>
  error instanceof Error ? error.message : "";

/** The library's errors are codes (seal/src/error.rs). People get words. */
const WORDS: Record<string, string> = {
  removed: "A parent took this device out of the locked chat.",
  not_joined: "A parent has to let this device into the locked chat first.",
  too_long: "That message is too long.",
};
function inWords(error: unknown): unknown {
  const code = codeOfError(error);
  if (!/^([a-z_]+$|internal:)/.test(code)) return error;
  const words = WORDS[code] ?? "The locked chat didn't work. Try again.";
  return new Error(words, { cause: error });
}

/** One device's side of the family's sealed chat. */
export class SealedChat {
  constructor(private readonly kit: SealKit) {}

  /** Follows the family's changes and opens what is new in the chat. */
  sync(
    view: FamilyRoomView,
    person: string,
  ): Promise<{ view: FamilyRoomView; status: SealStatus }> {
    return this.as(person, async () => {
      const { isGuardian } = view.me;
      const opened = await this.kit.store.opened();
      const fresh = new Map<string, OpenedMessage>();
      const sealed = await Promise.all(
        view.chat
          .filter(({ text }) => looksSealed(text))
          .map(async (message) => ({
            message,
            key: await this.kit.digest(message.text),
          })),
      );

      const session = await this.enter(person, isGuardian, (device) => {
        for (const { message, key } of sealed) {
          if (opened.get(key) ?? fresh.get(key)) continue;
          const text = this.open(device, message);
          if (text !== undefined) fresh.set(key, { text });
        }
      });
      const { saved, news } = session;
      using device = session.device;

      const texts = new Map<string, string | null>();
      for (const { message, key } of sealed) {
        const known = fresh.get(key) ?? opened.get(key);
        if (!known) continue;
        texts.set(message.id, known.text);
        if (known.id !== message.id) {
          const at = message.dateCreated;
          fresh.set(key, { ...known, id: message.id, at });
        }
      }
      saved.state = device.save();
      await this.kit.store.save(saved, fresh, takenDown(view, opened));

      const isIn = device.isIn();
      return {
        view: {
          ...view,
          chat: view.chat.map((message) => {
            if (!looksSealed(message.text)) {
              return { ...message, seal: "plain" as const };
            }
            const text = texts.get(message.id);
            return typeof text === "string"
              ? { ...message, text }
              : {
                  ...message,
                  text: isIn ? LOCKED : NOT_IN,
                  seal: "locked" as const,
                };
          }),
        },
        status: {
          me: { person, device: saved.device },
          isIn,
          isOut: !isIn && saved.group !== null,
          isStarted: news.group !== null,
          code: saved.keyPackage && this.kit.seal.codeOf(saved.keyPackage),
          familyCode: isIn ? device.familyCode() : null,
          asking: news.devices.flatMap((asking) => {
            const code = this.codeFor(asking);
            return code ? [{ ...asking, code }] : [];
          }),
          devices: news.devices.filter(({ keyPackage }) => !keyPackage),
        },
      };
    });
  }

  /** Seals a text for the chat. The device is saved before anything is sent. */
  write(text: string, person: string, isGuardian: boolean): Promise<string> {
    return this.as(person, async () => {
      const { device: open, saved } = await this.enter(person, isGuardian);
      using device = open;
      const sealed = device.seal(text);
      saved.state = device.save();
      const key = await this.kit.digest(sealed);
      await this.kit.store.save(saved, new Map([[key, { text }]]));
      return sealed;
    });
  }

  /** Lets in the devices whose codes a parent has compared. */
  letIn(devices: AskingDevice[], person: string) {
    const added = devices.map(({ person, device }) => ({ person, device }));
    const packages = devices.map((asking) => {
      // The code belongs to these exact keys, so nothing is looked up again.
      if (this.codeFor(asking) !== asking.code || !asking.keyPackage) {
        throw new Error("This device's code has changed. Compare it again.");
      }
      return fromBase64(asking.keyPackage);
    });
    return this.change(person, { added, removed: [] }, (device) =>
      device.add(packages),
    );
  }

  /** Takes devices out. They read nothing written from then on. */
  takeOut(devices: DeviceName[], person: string) {
    const removed = devices.map(({ person, device }) => ({ person, device }));
    return this.change(person, { added: [], removed }, (device) =>
      device.remove(removed.map(nameOf)),
    );
  }

  /** This device is out. It asks again as a new one. */
  askAgain(): Promise<void> {
    return this.kit.alone(() => this.kit.store.forgetDevice());
  }

  /**
   * For a parent, when no device that could let others in is left. Every device
   * asks again, and no device can open what was written before on a new one.
   */
  startOver(person: string): Promise<void> {
    return this.as(person, async () => {
      const old = await this.kit.store.device();
      const news = await this.kit.server.look(old?.device ?? this.newId(), 0);
      const { device: open, saved } = this.fresh(person);
      using device = open;
      await this.start(device, saved, news.group);
    });
  }

  private newId() {
    return this.kit.newId();
  }

  /** Alone, and with nothing here of whoever used this device before. */
  private as<T>(person: string, run: () => Promise<T>): Promise<T> {
    return this.kit.alone(async () => {
      const device = await this.kit.store.device();
      if (device && device.person !== person) await this.kit.store.forgetAll();
      return run().catch((error) => {
        throw inWords(error);
      });
    });
  }

  private fresh(person: string) {
    const name = this.newId();
    const device = new this.kit.seal.SealDevice(person, name);
    const saved: SavedDevice = {
      person,
      device: name,
      state: device.save(),
      group: null,
      sent: null,
      keyPackage: null,
    };
    return { device, saved };
  }

  private async keep(device: Seal.SealDevice, saved: SavedDevice) {
    saved.state = device.save();
    await this.kit.store.save(saved, new Map());
  }

  /**
   * This device, up to date with the family's changes, or asking to be let in.
   * `each` runs before every change and once more at the end, because a
   * message is opened with the keys of its own time.
   */
  private async enter(
    person: string,
    isGuardian: boolean,
    each: (device: Seal.SealDevice) => void = () => undefined,
  ): Promise<{
    device: Seal.SealDevice;
    saved: SavedDevice;
    news: DeviceNews;
  }> {
    const { seal, server, kind } = this.kit;
    const known = await this.kit.store.device();
    let mine: { device: Seal.SealDevice; saved: SavedDevice };
    if (known) {
      mine = { device: seal.SealDevice.load(known.state), saved: known };
    } else {
      mine = this.fresh(person);
    }
    const { device, saved } = mine;
    const isNew = saved !== known;

    const since = device.isIn() ? device.epoch() : 0;
    let news = await server.look(saved.device, since);
    if (saved.group && news.group && news.group !== saved.group) {
      // A parent started over. What was read stays; the keys are worth nothing.
      device.free();
      await this.kit.store.forgetDevice();
      return this.enter(person, isGuardian, each);
    }

    if (!news.group) {
      // A TV can't compare codes, so it never goes first.
      if (!isGuardian || kind === "tv") return { ...mine, news };
      if (!(await this.start(device, saved, null))) {
        device.free();
        return this.enter(person, isGuardian, each);
      }
      news = await server.look(saved.device, 0);
    } else if (!saved.group && news.welcome) {
      device.join(news.group, fromBase64(news.welcome));
      saved.group = news.group;
      saved.keyPackage = null;
      await this.keep(device, saved);
    } else if (!saved.group && (isNew || !news.asked)) {
      saved.keyPackage = device.keyPackage();
      await this.keep(device, saved);
      await server.ask(saved.device, kind, toBase64(saved.keyPackage));
    }

    if (saved.sent) {
      // No answer came last time. The server knows whether it took this one.
      if (await server.change(saved.sent)) {
        news = await server.look(saved.device, since);
      }
    }
    for (const { epoch, commit } of news.changes) {
      if (!device.isIn()) break;
      if (epoch < device.epoch()) continue;
      each(device);
      device.apply(fromBase64(commit));
    }
    if (device.isIn()) {
      if (device.waiting()) device.discard();
      each(device);
    }
    if (saved.sent) {
      saved.sent = null;
      await this.keep(device, saved);
    }
    return { device, saved, news };
  }

  /** Starts the family's group. False when another parent's device was first. */
  private async start(
    device: Seal.SealDevice,
    saved: SavedDevice,
    instead: string | null,
  ): Promise<boolean> {
    if (!saved.group) {
      saved.group = this.newId();
      saved.keyPackage = null;
      device.create(saved.group);
      await this.keep(device, saved);
    }
    const group = await this.kit.server.start(
      saved.device,
      this.kit.kind,
      saved.group,
      instead,
    );
    return group === saved.group;
  }

  private change(
    person: string,
    who: Pick<NewChange, "added" | "removed">,
    make: (device: Seal.SealDevice) => Seal.Change,
  ): Promise<void> {
    return this.as(person, async () => {
      for (let attempt = 0; attempt < TRIES; attempt += 1) {
        const { device: open, saved } = await this.enter(person, true);
        using device = open;
        using change = make(device);
        saved.sent = {
          ...who,
          group: saved.group ?? "",
          epoch: change.epoch,
          commit: toBase64(change.commit),
          welcome: who.added.length ? toBase64(change.welcome!) : null,
        };
        await this.keep(device, saved);
        if (await this.kit.server.change(saved.sent)) {
          device.confirm().free();
          saved.sent = null;
          await this.keep(device, saved);
          return;
        }
      }
      throw new Error("The family's devices are changing. Try again.");
    });
  }

  /** The text, null when it never will open, undefined when it may yet. */
  private open(
    device: Seal.SealDevice,
    { text, author }: FamilyMessage,
  ): string | null | undefined {
    if (!device.isIn()) return undefined;
    try {
      using message = device.open(text);
      // The server says who wrote it. The seal has to agree.
      return message.person === author.id ? message.text : null;
    } catch (error) {
      return codeOfError(error) === "behind" ? undefined : null;
    }
  }

  /** Null when its keys are missing, damaged or someone else's. */
  private codeFor(asking: FamilyDevice): string | null {
    if (!asking.keyPackage) return null;
    try {
      const keys = fromBase64(asking.keyPackage);
      return this.kit.seal.ownerOf(keys) === nameOf(asking)
        ? this.kit.seal.codeOf(keys)
        : null;
    } catch {
      return null;
    }
  }
}

/** What was taken down from the part of the chat on screen goes here too. */
function takenDown(
  { chat, hasEarlierChat }: FamilyRoomView,
  opened: Map<string, OpenedMessage>,
): string[] {
  const shown = new Set(chat.map(({ id }) => id));
  const from = hasEarlierChat ? chat[0]?.dateCreated : "";
  return [...opened]
    .filter(
      ([, { id, at }]) =>
        id && at && from !== undefined && at >= from && !shown.has(id),
    )
    .map(([key]) => key);
}
