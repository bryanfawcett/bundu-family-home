import type { FamilyRoomView } from "./messages";
import { browserStore } from "./sealed/store";

/**
 * The last messages this device saw, in IndexedDB, so they show at once while
 * the current ones load, or when there is no connection. Storage may be
 * blocked or full, and then the app simply works without a copy.
 */
const DATABASE = "bundu-family";
const STORE = "room";
const KEY = "latest";

function run<T>(
  mode: IDBTransactionMode,
  act: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  return new Promise((resolve) => {
    const giveUp = () => resolve(undefined);
    try {
      const opening = indexedDB.open(DATABASE, 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
      opening.onerror = giveUp;
      opening.onsuccess = () => {
        const database = opening.result;
        const transaction = database.transaction(STORE, mode);
        const request = act(transaction.objectStore(STORE));
        transaction.oncomplete = () => {
          database.close();
          resolve(request.result);
        };
        transaction.onabort = () => {
          database.close();
          giveUp();
        };
      };
    } catch {
      giveUp();
    }
  });
}

export const readLocalCopy = () =>
  run<FamilyRoomView | undefined>("readonly", (store) => store.get(KEY));

export const saveLocalCopy = (view: FamilyRoomView) =>
  run("readwrite", (store) => store.put(view, KEY));

/** For signing out, and for a device that moves to another family. */
export async function forgetLocalCopy() {
  await run("readwrite", (store) => store.clear());
  // A parent then has to let this device into a sealed chat again.
  await browserStore.forgetAll().catch(() => undefined);
}
