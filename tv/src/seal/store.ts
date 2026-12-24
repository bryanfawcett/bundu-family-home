import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import type { FamilyRoomView } from "../../../lib/family/messages";
import type {
  OpenedMessage,
  SavedDevice,
  SealStore,
} from "../../../lib/family/sealed/chat";

/**
 * This device's keys and the messages it has opened, as the browser's store is
 * for the website (lib/family/sealed/store.ts). A failure here is an error: a
 * device that forgets which keys it used up could not go on safely. The file
 * has a folder of its own, because a backup would bring back used keys.
 */

interface DeviceRow {
  details: string;
  state: Uint8Array;
  key_package: Uint8Array | null;
}
interface OpenedRow {
  key: string;
  message: string;
}

export interface AppStore extends SealStore {
  /** The room as it was last shown, with its messages opened. */
  room(): FamilyRoomView | null;
  keepRoom(room: FamilyRoomView): void;
}

export function appStore(library: { folder(): string }): AppStore {
  let opened: SQLiteDatabase | undefined;
  const database = () => {
    if (!opened) {
      opened = openDatabaseSync("family-seal.db", {}, library.folder());
      // On disk before a message goes out, and used keys are written over.
      opened.execSync(`
        PRAGMA synchronous = FULL;
        PRAGMA secure_delete = ON;
        CREATE TABLE IF NOT EXISTS device (
          only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
          details TEXT NOT NULL,
          state BLOB NOT NULL,
          key_package BLOB
        );
        CREATE TABLE IF NOT EXISTS opened (
          key TEXT PRIMARY KEY,
          message TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS room (
          only_row INTEGER PRIMARY KEY CHECK (only_row = 1),
          view TEXT NOT NULL
        );
      `);
    }
    return opened;
  };

  return {
    async device() {
      const row = database().getFirstSync<DeviceRow>("SELECT * FROM device");
      if (!row) return undefined;
      const saved: Omit<SavedDevice, "state" | "keyPackage"> = JSON.parse(
        row.details,
      );
      return { ...saved, state: row.state, keyPackage: row.key_package };
    },
    async opened() {
      const rows = database().getAllSync<OpenedRow>("SELECT * FROM opened");
      return new Map(
        rows.map(({ key, message }): [string, OpenedMessage] => [
          key,
          JSON.parse(message),
        ]),
      );
    },
    async save({ state, keyPackage, ...details }, texts, gone = []) {
      const file = database();
      file.withTransactionSync(() => {
        file.runSync(
          "INSERT OR REPLACE INTO device VALUES (1, ?, ?, ?)",
          JSON.stringify(details),
          state,
          keyPackage,
        );
        for (const [key, message] of texts) {
          file.runSync(
            "INSERT OR REPLACE INTO opened VALUES (?, ?)",
            key,
            JSON.stringify(message),
          );
        }
        for (const key of gone) {
          file.runSync("DELETE FROM opened WHERE key = ?", key);
        }
      });
    },
    async forgetDevice() {
      database().execSync("DELETE FROM device");
    },
    async forgetAll() {
      const file = database();
      file.withTransactionSync(() =>
        file.execSync(
          "DELETE FROM device; DELETE FROM opened; DELETE FROM room",
        ),
      );
    },
    room() {
      const row = database().getFirstSync<{ view: string }>(
        "SELECT view FROM room",
      );
      return row && JSON.parse(row.view);
    },
    keepRoom(room) {
      database().runSync(
        "INSERT OR REPLACE INTO room VALUES (1, ?)",
        JSON.stringify(room),
      );
    },
  };
}
