/* tslint:disable */
/* eslint-disable */

export class Change {
  private constructor();
  free(): void;
  [Symbol.dispose](): void;
  get commit(): Uint8Array;
  set commit(value: Uint8Array | number[]);
  epoch: number;
  get welcome(): Uint8Array | undefined;
  set welcome(value: Uint8Array | number[] | null | undefined);
}

/**
 * Devices are `person/device`.
 */
export class Followed {
  private constructor();
  free(): void;
  [Symbol.dispose](): void;
  added: string[];
  by: string;
  removedMe: boolean;
  removed: string[];
}

export class Message {
  private constructor();
  free(): void;
  [Symbol.dispose](): void;
  device: string;
  person: string;
  text: string;
}

export class SealDevice {
  free(): void;
  [Symbol.dispose](): void;
  add(key_packages: Uint8Array[]): Change;
  apply(commit: Uint8Array | number[]): Followed;
  confirm(): Followed;
  create(family: string): void;
  discard(): void;
  epoch(): number;
  familyCode(): string;
  isIn(): boolean;
  join(family: string, welcome: Uint8Array | number[]): void;
  keyPackage(): Uint8Array;
  static load(state: Uint8Array | number[]): SealDevice;
  members(): string[];
  constructor(person: string, device: string);
  open(sealed: string): Message;
  /**
   * Devices as `person/device`.
   */
  remove(devices: string[]): Change;
  renew(): Change;
  save(): Uint8Array;
  seal(text: string): string;
  waiting(): Uint8Array | undefined;
}

export function codeOf(key_package: Uint8Array | number[]): string;

export function epochOf(sealed: string): number;

export function isSealed(text: string): boolean;

/**
 * `person/device`.
 */
export function ownerOf(key_package: Uint8Array | number[]): string;

export type InitInput =
  RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly __wbg_change_free: (a: number, b: number) => void;
  readonly __wbg_followed_free: (a: number, b: number) => void;
  readonly __wbg_get_change_commit: (a: number, b: number) => void;
  readonly __wbg_get_change_epoch: (a: number) => number;
  readonly __wbg_get_change_welcome: (a: number, b: number) => void;
  readonly __wbg_get_followed_added: (a: number, b: number) => void;
  readonly __wbg_get_followed_by: (a: number, b: number) => void;
  readonly __wbg_get_followed_removed: (a: number, b: number) => void;
  readonly __wbg_get_followed_removedMe: (a: number) => number;
  readonly __wbg_get_message_device: (a: number, b: number) => void;
  readonly __wbg_get_message_person: (a: number, b: number) => void;
  readonly __wbg_get_message_text: (a: number, b: number) => void;
  readonly __wbg_message_free: (a: number, b: number) => void;
  readonly __wbg_sealdevice_free: (a: number, b: number) => void;
  readonly __wbg_set_change_commit: (a: number, b: number, c: number) => void;
  readonly __wbg_set_change_epoch: (a: number, b: number) => void;
  readonly __wbg_set_change_welcome: (a: number, b: number, c: number) => void;
  readonly __wbg_set_followed_added: (a: number, b: number, c: number) => void;
  readonly __wbg_set_followed_by: (a: number, b: number, c: number) => void;
  readonly __wbg_set_followed_removed: (
    a: number,
    b: number,
    c: number,
  ) => void;
  readonly __wbg_set_followed_removedMe: (a: number, b: number) => void;
  readonly __wbg_set_message_device: (a: number, b: number, c: number) => void;
  readonly __wbg_set_message_person: (a: number, b: number, c: number) => void;
  readonly __wbg_set_message_text: (a: number, b: number, c: number) => void;
  readonly codeOf: (a: number, b: number, c: number) => void;
  readonly epochOf: (a: number, b: number, c: number) => void;
  readonly isSealed: (a: number, b: number) => number;
  readonly ownerOf: (a: number, b: number, c: number) => void;
  readonly sealdevice_add: (a: number, b: number, c: number, d: number) => void;
  readonly sealdevice_apply: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => void;
  readonly sealdevice_confirm: (a: number, b: number) => void;
  readonly sealdevice_create: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => void;
  readonly sealdevice_discard: (a: number, b: number) => void;
  readonly sealdevice_epoch: (a: number, b: number) => void;
  readonly sealdevice_familyCode: (a: number, b: number) => void;
  readonly sealdevice_isIn: (a: number) => number;
  readonly sealdevice_join: (
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ) => void;
  readonly sealdevice_keyPackage: (a: number, b: number) => void;
  readonly sealdevice_load: (a: number, b: number, c: number) => void;
  readonly sealdevice_members: (a: number, b: number) => void;
  readonly sealdevice_new: (
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
  ) => void;
  readonly sealdevice_open: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => void;
  readonly sealdevice_remove: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => void;
  readonly sealdevice_renew: (a: number, b: number) => void;
  readonly sealdevice_save: (a: number, b: number) => void;
  readonly sealdevice_seal: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => void;
  readonly sealdevice_waiting: (a: number, b: number) => void;
  readonly __wbindgen_export: (a: number, b: number) => number;
  readonly __wbindgen_export2: (
    a: number,
    b: number,
    c: number,
    d: number,
  ) => number;
  readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
  readonly __wbindgen_export4: (a: number) => void;
  readonly __wbindgen_export5: () => number;
  readonly __wbindgen_externrefs: WebAssembly.Table;
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
  readonly __wbindgen_export6: (a: number) => void;
  readonly __wbindgen_export7: (a: number, b: number) => void;
  readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(
  module: { module: SyncInitInput } | SyncInitInput,
): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init(
  module_or_path?:
    | { module_or_path: InitInput | Promise<InitInput> }
    | InitInput
    | Promise<InitInput>,
): Promise<InitOutput>;
