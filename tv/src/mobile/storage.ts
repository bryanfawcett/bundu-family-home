import Storage from "expo-sqlite/kv-store";
import type { FamilyRoomView } from "../../../lib/family/messages";
import type { NotificationChoices } from "../../../lib/family/notifications";
import type { Place } from "../apple/preferences";
import type { FamilyDay, WeatherFacts } from "./widgets/facts";
import {
  forgetSealed,
  isSealed,
  keepSealedRoom,
  keptSealedRoom,
} from "../seal";

/**
 * A small database on the phone or tablet, as the browser's IndexedDB is for
 * the website: the settings, the last messages and the last place, so that the
 * family home opens without a connection.
 */
const FAMILY = "family";
const PREFERENCES = "preferences";
const MESSAGES = "messages";
const PLACE = "place";
const CALLER = "caller";
const NOTIFICATIONS = "notifications";
const FAMILY_DAY = "family-day";
const WIDGET_WEATHER = "widget-weather";
const DECLINED = "notifications-declined";

export interface SavedNotifications extends NotificationChoices {
  /** Where the family home sends them, to stop them when signing out. */
  token: string;
}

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
  ) ?? safely(keptSealedRoom);

/** A locked chat is not kept here, because this database is in backups. */
export const saveMessages = (room: FamilyRoomView) =>
  safely(() => {
    if (!isSealed(room)) Storage.setItemSync(MESSAGES, JSON.stringify(room));
    else {
      Storage.removeItemSync(MESSAGES);
      keepSealedRoom(room);
    }
  });

export const readPlace = () =>
  safely(
    () => JSON.parse(Storage.getItemSync(PLACE) ?? "null") as Place | null,
  );

export const savePlace = (place: Place) =>
  safely(() => Storage.setItemSync(PLACE, JSON.stringify(place)));

/** What the family calls the person who last joined a call here. */
export const readCaller = () => safely(() => Storage.getItemSync(CALLER));

export const saveCaller = (name: string) =>
  safely(() => Storage.setItemSync(CALLER, name));

/** What this phone or tablet tells of. Null until someone turns it on. */
export const readNotifications = () =>
  safely(
    () =>
      JSON.parse(
        Storage.getItemSync(NOTIFICATIONS) ?? "null",
      ) as SavedNotifications | null,
  );

export const saveNotifications = (saved: SavedNotifications | null) =>
  safely(() =>
    saved
      ? Storage.setItemSync(NOTIFICATIONS, JSON.stringify(saved))
      : Storage.removeItemSync(NOTIFICATIONS),
  );

/** The day that the countdown widget counts to. */
export const readFamilyDay = () =>
  safely(
    () =>
      JSON.parse(Storage.getItemSync(FAMILY_DAY) ?? "null") as FamilyDay | null,
  );

export const saveFamilyDay = (day: FamilyDay) =>
  safely(() => Storage.setItemSync(FAMILY_DAY, JSON.stringify(day)));

export interface WidgetWeather {
  /** Null for this phone's own position, which only the open app may use. */
  place: Place | null;
  shownAt: number;
  facts: WeatherFacts;
}

/** What the weather widget shows, for when the app is closed. */
export const readWidgetWeather = () =>
  safely(
    () =>
      JSON.parse(
        Storage.getItemSync(WIDGET_WEATHER) ?? "null",
      ) as WidgetWeather | null,
  );

export const saveWidgetWeather = (shown: WidgetWeather) =>
  safely(() => Storage.setItemSync(WIDGET_WEATHER, JSON.stringify(shown)));

/** Whether someone here said "Not now" to notifications. */
export const hasDeclinedNotifications = () =>
  !!safely(() => Storage.getItemSync(DECLINED));

export const declineNotifications = () =>
  safely(() => Storage.setItemSync(DECLINED, "yes"));

const photoReminder = (personId: string) => `photo-reminder-${personId}`;

/** Whether this person has read, on this phone, what to think of first. */
export const hasReadPhotoReminder = (personId: string) =>
  !!safely(() => Storage.getItemSync(photoReminder(personId)));

export const savePhotoReminder = (personId: string) =>
  safely(() => Storage.setItemSync(photoReminder(personId), "read"));

/** Nobody is signed in any more. The settings belong to the phone, and stay. */
export function forgetPerson() {
  safely(() => Storage.removeItemSync(MESSAGES));
  safely(() => Storage.removeItemSync(PLACE));
  safely(() => Storage.removeItemSync(CALLER));
  safely(() => Storage.removeItemSync(NOTIFICATIONS));
  safely(() => Storage.removeItemSync(DECLINED));
  safely(() => Storage.removeItemSync(FAMILY_DAY));
  safely(() => Storage.removeItemSync(WIDGET_WEATHER));
  void forgetSealed().catch(() => {});
}

/** Another family on this phone starts with nothing of the last one's. */
export function rememberFamily(familyId: string) {
  safely(() => {
    if (Storage.getItemSync(FAMILY) !== familyId) {
      Storage.clearSync();
      void forgetSealed().catch(() => {});
    }
    Storage.setItemSync(FAMILY, familyId);
  });
}
