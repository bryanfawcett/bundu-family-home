import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import {
  CHANNELS,
  DEFAULT_CHOICES,
  type NotificationChoices,
  type NotificationTarget,
} from "../../../lib/family/notifications";
import { SignedOutError } from "../apple/api";
import { SAMPLE } from "../apple/sample";
import { forgetPhone, savePhone } from "./api";
import type { Open } from "./navigation";
import {
  declineNotifications,
  hasDeclinedNotifications,
  readNotifications,
  saveNotifications,
  type SavedNotifications,
} from "./storage";

/**
 * What this phone or tablet tells of while the app is closed. Nothing asks for
 * permission until `turnOn` is called, which is for a tap.
 */

const { DEFAULT, LOW, HIGH } = Notifications.AndroidImportance;
const ANDROID_CHANNELS = [
  { id: CHANNELS.messages, name: "Chat", importance: DEFAULT },
  { id: CHANNELS.notices, name: "Board", importance: DEFAULT },
  { id: CHANNELS.calls, name: "Family calls", importance: HIGH },
  { id: CHANNELS.quiet, name: "Without a sound", importance: LOW },
];

/** Whether this version of the app can be told of anything at all. */
const CAN_NOTIFY =
  SAMPLE ||
  Platform.OS === "ios" ||
  Constants.expoConfig?.extra?.canNotifyAndroid === true;

const FAILED = "That didn't work. Check your connection and try again.";
export const REFUSED =
  "Notifications are off for this app in the device's own settings.";

/** What is on the screen, which needs no notification of itself. */
let showing: string | undefined;

Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const opens = request.content.data?.opens;
    const isHere = opens === "call" ? showing === "call" : showing === "family";
    return {
      shouldShowBanner: !isHere,
      shouldShowList: !isHere,
      shouldPlaySound: false,
      shouldSetBadge: false,
    };
  },
});

async function prepareChannels() {
  if (Platform.OS !== "android") return;
  for (const { id, ...channel } of ANDROID_CHANNELS) {
    await Notifications.setNotificationChannelAsync(id, channel);
  }
}

async function findToken(): Promise<string> {
  if (SAMPLE) return "ExponentPushToken[made-up-phone]";
  const projectId: string = Constants.expoConfig?.extra?.eas?.projectId;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** The made-up family has nobody to write, so the phone does it itself. */
const tellSample = () =>
  Notifications.scheduleNotificationAsync({
    content: {
      title: "Family chat",
      body: "Rudo answered you",
      data: { opens: "chat" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 8,
      channelId: CHANNELS.messages,
    },
  });

const save = async (saved: SavedNotifications) => {
  if (SAMPLE) return;
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  await savePhone({ ...saved, timeZone });
};

/** Signing out: this phone hears nothing more of the family. */
export async function stopNotifications() {
  const saved = readNotifications();
  if (!saved) return;
  saveNotifications(null);
  if (!SAMPLE) {
    // Without a connection the phone still stops listening, and the family
    // home learns of it the next time it tries.
    await Promise.allSettled([
      forgetPhone(saved.token),
      Notifications.unregisterForNotificationsAsync(),
    ]);
  }
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

export function useNotifications(onSignedOut: () => void) {
  const [saved, setSaved] = useState(readNotifications);
  const [isRefused, setRefused] = useState(false);
  const [declined, setDeclined] = useState(hasDeclinedNotifications);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const latest = useRef(saved);

  const keep = useCallback((next: SavedNotifications | null) => {
    latest.current = next;
    saveNotifications(next);
    setSaved(next);
  }, []);

  /** Runs one change at a time, and keeps what to say when it fails. */
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      if (error instanceof SignedOutError) onSignedOut();
      else setProblem(FAILED);
    } finally {
      setBusy(false);
    }
  };

  // The phone's address and time zone can change, and the family home forgets
  // a phone that never comes back.
  useEffect(() => {
    const renew = async () => {
      const { granted } = await Notifications.getPermissionsAsync();
      setRefused(!granted);
      if (!latest.current || !granted) return;
      const next = { ...latest.current, token: await findToken() };
      await save(next);
      // Someone may have turned it off in the meantime.
      if (latest.current) keep({ ...latest.current, token: next.token });
    };
    const again = () => void renew().catch(() => {});
    again();
    const waking = AppState.addEventListener("change", (state) => {
      if (state === "active") again();
    });
    return () => waking.remove();
  }, [keep]);

  const turnOn = () =>
    run(async () => {
      // Android asks nothing until there is a channel.
      await prepareChannels();
      const { granted } = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true },
      });
      setRefused(!granted);
      if (!granted) return setProblem(REFUSED);
      const next = { ...DEFAULT_CHOICES, token: await findToken() };
      await save(next);
      keep(next);
      if (SAMPLE) await tellSample();
    });

  const turnOff = () =>
    run(async () => {
      if (saved && !SAMPLE) await forgetPhone(saved.token);
      keep(null);
    });

  const change = (choices: Partial<NotificationChoices>) =>
    run(async () => {
      if (!saved) return;
      const next = { ...saved, ...choices };
      await save(next);
      keep(next);
    });

  return {
    isPossible: CAN_NOTIFY,
    /** Null while they are off. */
    choices: saved,
    isRefused,
    /** Whether to offer them, which stops after "Not now". */
    isOffered: CAN_NOTIFY && !saved && !declined,
    problem,
    turnOn,
    turnOff,
    change,
    decline: () => {
      declineNotifications();
      setDeclined(true);
    },
  };
}

export type NotificationSettings = ReturnType<typeof useNotifications>;

const PAGES: Record<NotificationTarget, Parameters<Open>> = {
  chat: ["family", "chat"],
  board: ["family", "board"],
  call: ["call"],
};

/** Opens what a tapped notification is about, and clears those that are seen. */
export function useNotificationTaps(page: string, open: Open) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const opens = response?.notification.request.content.data?.opens;
    if (typeof opens !== "string" || !(opens in PAGES)) return;
    // Else the next start of the app would open it again.
    Notifications.clearLastNotificationResponse();
    open(...PAGES[opens as NotificationTarget]);
  }, [response, open]);

  useEffect(() => {
    showing = page;
    if (page !== "family") return;
    const clear = () => {
      void Notifications.dismissAllNotificationsAsync().catch(() => {});
    };
    clear();
    const waking = AppState.addEventListener("change", (state) => {
      if (state === "active") clear();
    });
    return () => waking.remove();
  }, [page]);
}
