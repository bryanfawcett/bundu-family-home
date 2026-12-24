import Storage from "expo-sqlite/kv-store";
import type { FamilyRoomView } from "../../../lib/family/messages";

/**
 * A small database on the phone or tablet, as the browser's IndexedDB is for
 * the website: the settings, and the last messages, so that they open quickly
 * and without a connection.
 */
const FAMILY = "family";
const PREFERENCES = "preferences";
const MESSAGES = "messages";

/** Something wrong with the database must never keep the app from opening. */
function safely<T>(work: () => T): T | null {
  try {
    return work();
  } catch {
    return null;
  }
}

export const readSaved = () =>
  safely(() => Storage.getItemSync(PREFERENCES)) ?? undefined;

export const savePreferences = (preferences: object) =>
  safely(() => Storage.setItemSync(PREFERENCES, JSON.stringify(preferences)));

export const readMessages = () =>
  safely(
    () =>
      JSON.parse(
        Storage.getItemSync(MESSAGES) ?? "null",
      ) as FamilyRoomView | null,
  );

export const saveMessages = (room: FamilyRoomView) =>
  safely(() => Storage.setItemSync(MESSAGES, JSON.stringify(room)));

export const forgetMessages = () =>
  safely(() => Storage.removeItemSync(MESSAGES));

/** Another family on this phone starts with nothing of the last one's. */
export function rememberFamily(familyId: string) {
  safely(() => {
    if (Storage.getItemSync(FAMILY) !== familyId) Storage.clearSync();
    Storage.setItemSync(FAMILY, familyId);
  });
}
