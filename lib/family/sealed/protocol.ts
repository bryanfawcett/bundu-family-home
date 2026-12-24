/**
 * What the devices of a family and the server say to each other so that the
 * chat can be sealed from device to device. The server keeps the list and the
 * order; it never has a key. Bytes travel as base64. The sealing itself is in
 * seal/, and its README says what it does and doesn't protect.
 */

export const DEVICES_PATH = "devices";

export const DEVICE_KINDS = ["phone", "tablet", "tv", "computer"] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** The most characters Campfire takes for one message. */
export const MAX_SEALED_LENGTH = 10_000;

/** One device of one person, by id. */
export interface DeviceName {
  person: string;
  device: string;
}

export interface FamilyDevice extends DeviceName {
  kind: DeviceKind;
  /** What it asks to be let in with. Null once it is in. */
  keyPackage: string | null;
}

/** A change to who is in, as every device has to follow it. */
export interface SealedChange {
  /** Changes are numbered from 0. There is one of each number. */
  epoch: number;
  commit: string;
}

export interface NewChange extends SealedChange {
  group: string;
  /** For the devices this lets in. */
  welcome: string | null;
  added: DeviceName[];
  removed: DeviceName[];
}

/** What the server knows, for one device. */
export interface DeviceNews {
  /** The family's sealed group, or null before a parent starts it. */
  group: string | null;
  changes: SealedChange[];
  /** What this device joins with, once a parent has let it in. */
  welcome: string | null;
  /** The server has this device's request. */
  asked: boolean;
  /** Everyone's, for a parent. Others only learn of their own. */
  devices: FamilyDevice[];
}

/** Text that only the family's devices can read. */
export const looksSealed = (text: string) =>
  /^sealed\d+\.\d+\.\d+\.[\w-]+$/.test(text);
