import {
  fromBase64,
  toBase64,
  type SealKit,
} from "../../../lib/family/sealed/chat";

/** Hermes has no name for it yet. The build uses this one too. */
// @ts-expect-error It can't be written to where it exists.
Symbol.dispose ??= Symbol.for("Symbol.dispose");

/** Takes one request and gives its answer, both JSON: seal/src/native.rs. */
export type NativeCall = (request: string) => string;

/** The library with the calls that the website's copy has (seal/src/web.rs). */
export function nativeSeal(call: NativeCall): SealKit["seal"] {
  function ask(request: object) {
    const { ok, error } = JSON.parse(call(JSON.stringify(request)));
    // The code is all there is to an error, as on the website.
    if (error) throw new Error(error);
    return ok;
  }

  const letGo = { free() {}, [Symbol.dispose]() {} };
  const base64 = (bytes: Uint8Array | number[]) =>
    toBase64(Uint8Array.from(bytes));
  const change = (made: {
    epoch: number;
    commit: string;
    welcome: string | null;
  }) => ({
    ...letGo,
    epoch: made.epoch,
    commit: fromBase64(made.commit),
    welcome: made.welcome === null ? undefined : fromBase64(made.welcome),
  });

  class SealDevice {
    private id: number;

    constructor(person: string, name: string) {
      this.id = ask({ op: "new", person, name });
    }
    static load(state: Uint8Array | number[]): SealDevice {
      const device: SealDevice = Object.create(SealDevice.prototype);
      device.id = ask({ op: "load", state: base64(state) });
      return device;
    }

    private act(what: string, details?: object) {
      const act = { do: what, ...details };
      return ask({ op: "with", device: this.id, act });
    }

    free() {
      ask({ op: "free", device: this.id });
    }
    [Symbol.dispose]() {
      this.free();
    }
    save() {
      return fromBase64(this.act("save"));
    }
    keyPackage() {
      return fromBase64(this.act("keyPackage"));
    }
    create(family: string) {
      this.act("create", { family });
    }
    join(family: string, welcome: Uint8Array | number[]) {
      this.act("join", { family, bytes: base64(welcome) });
    }
    isIn(): boolean {
      return this.act("isIn");
    }
    epoch(): number {
      return this.act("epoch");
    }
    members(): string[] {
      return this.act("members");
    }
    familyCode(): string {
      return this.act("familyCode");
    }
    add(packages: Uint8Array[]) {
      return change(this.act("add", { packages: packages.map(base64) }));
    }
    remove(devices: string[]) {
      return change(this.act("remove", { devices }));
    }
    renew() {
      return change(this.act("renew"));
    }
    waiting() {
      const commit: string | null = this.act("waiting");
      return commit === null ? undefined : fromBase64(commit);
    }
    confirm() {
      return { ...letGo, ...this.act("confirm") };
    }
    discard() {
      this.act("discard");
    }
    apply(commit: Uint8Array | number[]) {
      return { ...letGo, ...this.act("apply", { bytes: base64(commit) }) };
    }
    seal(text: string): string {
      return this.act("seal", { text });
    }
    open(text: string) {
      return { ...letGo, ...this.act("open", { text }) };
    }
  }

  return {
    SealDevice,
    codeOf: (bytes) => ask({ op: "codeOf", bytes: base64(bytes) }),
    ownerOf: (bytes) => ask({ op: "ownerOf", bytes: base64(bytes) }),
    epochOf: (text) => ask({ op: "epochOf", text }),
  };
}
