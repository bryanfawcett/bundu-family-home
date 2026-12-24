import { env } from "cloudflare:workers";
import { RefusedError } from "../campfire";
import type { Family } from "../session";
import {
  DEVICE_KINDS,
  type DeviceKind,
  type DeviceName,
  type NewChange,
} from "./protocol";

/**
 * Which families' chat is sealed: WorkOS organization ids with commas between
 * them. Nobody's, until Fawcee says so. When it is switched on for a family,
 * declare it in cloudflare.config.ts, or a deploy may drop it.
 */
export const isSealedFamily = (organizationId: string) =>
  (process.env.SEALED_CHAT_ORGANIZATION_IDS ?? "")
    .split(",")
    .some((id) => id.trim() === organizationId);

/** A device picks its own id, and can only ever speak for its own person. */
const DEVICE_ID = /^[\w-]{8,100}$/;
const PERSON_ID = /^[\w-]{1,100}$/;
const BYTES = /^[A-Za-z0-9+/]+=*$/;

export const readDeviceId = (value: unknown): string | null =>
  typeof value === "string" && DEVICE_ID.test(value) ? value : null;

const readPersonId = (value: unknown): string | null =>
  typeof value === "string" && PERSON_ID.test(value) ? value : null;

export const readBytes64 = (
  value: unknown,
  maxLength: number,
): string | null =>
  typeof value === "string" && value.length <= maxLength && BYTES.test(value)
    ? value
    : null;

export const readKind = (value: unknown): DeviceKind =>
  DEVICE_KINDS.find((kind) => kind === value) ?? "computer";

export function readDevices(value: unknown): DeviceName[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const devices = value.map((item: Record<string, unknown> | null) => ({
    person: readPersonId(item?.person),
    device: readDeviceId(item?.device),
  }));
  return devices.every((d): d is DeviceName => !!d.person && !!d.device)
    ? devices
    : null;
}

/** The signed-in person, at the family's list of devices. */
export async function atTheSealRoom(family: Family) {
  const { organizationId } = family;
  if (!isSealedFamily(organizationId)) {
    throw new RefusedError("The chat isn't sealed");
  }
  const { person, isKeeper } = await family.place();
  const room = env.SEAL_ROOM.getByName(organizationId);
  const onlyParents = () => {
    if (!isKeeper) throw new RefusedError("Only a parent can do this");
  };
  return {
    look: (device: string, since: number) =>
      room.look({ person, device }, since, isKeeper),
    ask: (device: string, kind: DeviceKind, keyPackage: string) =>
      room.ask({ person, device }, kind, keyPackage),
    start(
      device: string,
      kind: DeviceKind,
      group: string,
      instead: string | null,
    ) {
      onlyParents();
      return room.start({ person, device }, kind, group, instead);
    },
    change(change: NewChange) {
      onlyParents();
      return room.change(change);
    },
  };
}
