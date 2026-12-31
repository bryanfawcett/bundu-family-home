import { useCallback, useContext, useEffect, useRef, useState } from "react";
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
import { PausedContext } from "../apple/use-refreshed";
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
const onScreen = new Set<string>();

Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const isHere = onScreen.has(String(request.content.data?.opens));
    return {
      // Nothing covers a call. It waits in the list.
      shouldShowBanner: !isHere && !onScreen.has("call"),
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
  const [problem, setProblem] = useState("");
  const latest = useRef(saved);

  const keep = useCallback((next: SavedNotifications | null) => {
    latest.current = next;
    saveNotifications(next);
    setSaved(next);
  }, []);

  // One thing at a time, in the order of the taps.
  const line = useRef<Promise<void>>(Promise.resolve());
  const queue = useCallback((work: () => Promise<void>) => {
    line.current = line.current.catch(() => {}).then(work);
    return line.current;
  }, []);
  /** What the family home knows. */
  const sent = useRef(saved);
  const send = useCallback(async (next: SavedNotifications) => {
    await save(next);
    sent.current = next;
  }, []);

  /** Runs what someone asked for, and keeps what to say when it fails. */
  const run = (work: () => Promise<void>) => {
    setProblem("");
    return queue(work).catch((error) => {
      if (error instanceof SignedOutError) onSignedOut();
      else setProblem(FAILED);
    });
  };

  // The phone's address and time zone can change, and the family home forgets
  // a phone that never comes back. So only someone opening the app counts.
  const renew = useCallback(() => {
    if (AppState.currentState !== "active") return;
    void queue(async () => {
      const { granted } = await Notifications.getPermissionsAsync();
      setRefused(!granted);
      if (!latest.current || !granted) return;
      const token = await findToken();
      if (!latest.current) return;
      const next = { ...latest.current, token };
      await send(next);
      // Someone may have changed it in the meantime, which is sent next.
      if (latest.current) keep({ ...latest.current, token });
    }).catch(() => {});
  }, [keep, queue, send]);
  const paused = useContext(PausedContext);
  useEffect(() => {
    if (paused) return;
    renew();
    const waking = AppState.addEventListener("change", renew);
    return () => waking.remove();
  }, [paused, renew]);

  const turnOn = () =>
    run(async () => {
      if (latest.current) return;
      // Android asks nothing until there is a channel.
      await prepareChannels();
      const { granted } = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true },
      });
      setRefused(!granted);
      if (!granted) return setProblem(REFUSED);
      const next = { ...DEFAULT_CHOICES, token: await findToken() };
      await send(next);
      keep(next);
      if (SAMPLE) await tellSample();
    });

  const turnOff = () =>
    run(async () => {
      if (latest.current && !SAMPLE) await forgetPhone(latest.current.token);
      keep(null);
    });

  /** Shows at once, and goes back if the family home can't be told. */
  const change = (choices: Partial<NotificationChoices>) => {
    if (!latest.current) return;
    keep({ ...latest.current, ...choices });
    return run(async () => {
      const next = latest.current;
      // A later tap has already been sent with this one.
      if (!next || next === sent.current) return;
      try {
        await send(next);
      } catch (error) {
        if (latest.current === next) keep(sent.current);
        throw error;
      }
    });
  };

  /** Signing out didn't work, so this phone still belongs to them. */
  const resume = () => {
    if (!latest.current) return;
    saveNotifications(latest.current);
    renew();
  };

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
    resume,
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

/** Opens what a tapped notification is about. */
export function useNotificationTaps(open: Open) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const opens = response?.notification.request.content.data?.opens;
    if (typeof opens !== "string" || !(opens in PAGES)) return;
    // Else the next start of the app would open it again.
    Notifications.clearLastNotificationResponse();
    open(...PAGES[opens as NotificationTarget]);
  }, [response, open]);
}

/** Takes away the notifications of what someone now sees in the app. */
async function clearSeen(seen: string[]) {
  const shown = await Notifications.getPresentedNotificationsAsync();
  for (const { request } of shown) {
    if (!seen.includes(String(request.content.data?.opens))) continue;
    await Notifications.dismissNotificationAsync(request.identifier);
  }
}

/** Says what is on the screen now, unless the website is open over it. */
export function useOnScreen(targets: NotificationTarget[]) {
  const paused = useContext(PausedContext);
  const seen = paused ? "" : targets.join(" ");
  useEffect(() => {
    if (!seen) return;
    const names = seen.split(" ");
    names.forEach((name) => onScreen.add(name));
    const clear = () => {
      if (AppState.currentState === "active")
        void clearSeen(names).catch(() => {});
    };
    clear();
    const waking = AppState.addEventListener("change", clear);
    return () => {
      names.forEach((name) => onScreen.delete(name));
      waking.remove();
    };
  }, [seen]);
}
