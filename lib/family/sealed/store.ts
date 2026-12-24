import type { OpenedMessage, SavedDevice, SealStore } from "./chat";

/**
 * This browser's keys and the messages it has opened, in IndexedDB. Unlike the
 * local copy, a failure here is an error: a device that forgets which keys it
 * used up could not go on safely.
 */
const DATABASE = "bundu-family-sealed";
const DEVICE = "device";
const OPENED = "opened";
const KEY = "this";

const done = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

async function run<T>(
  mode: IDBTransactionMode,
  act: (device: IDBObjectStore, opened: IDBObjectStore) => () => T,
): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore(DEVICE);
      opening.result.createObjectStore(OPENED);
    };
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });
  try {
    const transaction = database.transaction([DEVICE, OPENED], mode, {
      // On disk before the message goes out.
      durability: "strict",
    });
    const result = act(
      transaction.objectStore(DEVICE),
      transaction.objectStore(OPENED),
    );
    await done(transaction);
    return result();
  } finally {
    database.close();
  }
}

export const browserStore: SealStore = {
  device: () =>
    run("readonly", (device) => {
      const request: IDBRequest<SavedDevice | undefined> = device.get(KEY);
      return () => request.result;
    }),
  opened: () =>
    run("readonly", (_, opened) => {
      const keys = opened.getAllKeys();
      const values: IDBRequest<OpenedMessage[]> = opened.getAll();
      return () =>
        new Map(keys.result.map((key, i) => [String(key), values.result[i]]));
    }),
  save: (saved, texts, gone = []) =>
    run("readwrite", (device, opened) => {
      device.put(saved, KEY);
      for (const [key, text] of texts) opened.put(text, key);
      for (const key of gone) opened.delete(key);
      return () => undefined;
    }),
  forgetDevice: () =>
    run("readwrite", (device) => {
      device.clear();
      return () => undefined;
    }),
  forgetAll: () =>
    run("readwrite", (device, opened) => {
      device.clear();
      opened.clear();
      return () => undefined;
    }),
};
