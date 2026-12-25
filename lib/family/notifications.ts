/**
 * What a phone or tablet can be told of while the app is closed. The words name
 * who did something and never say what: they pass through Expo, and through
 * Apple or Google, and they show on a locked screen.
 */

/** Everything there is to switch on or off, in the order Settings shows it. */
export const NOTIFICATION_KINDS = [
  "messages",
  "replies",
  "notices",
  "calls",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Hours on the device's own clock, from 0 to 23. It may go past midnight. */
export interface QuietTime {
  from: number;
  to: number;
}

/** What one phone or tablet asks for. */
export interface NotificationChoices {
  kinds: NotificationKind[];
  /** Null when there is no quiet time. */
  quiet: QuietTime | null;
}

/** Children have phones here, so nights are quiet until someone changes it. */
export const DEFAULT_CHOICES: NotificationChoices = {
  kinds: [...NOTIFICATION_KINDS],
  quiet: { from: 20, to: 7 },
};

export interface PushDevice extends NotificationChoices {
  /** Where Expo finds this phone. Only that phone has it. */
  token: string;
  timeZone: string;
}

/** Android's name for how a notification arrives. The app makes these. */
export const CHANNELS = {
  messages: "messages",
  notices: "notices",
  calls: "calls",
  quiet: "quiet",
} as const;

/** What a tap opens in the app. */
export type NotificationTarget = "chat" | "board" | "call";

const isHour = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < 24;

function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value === "") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const isPushToken = (value: unknown): value is string =>
  typeof value === "string" &&
  /^Expo(?:nent)?PushToken\[[\w-]{10,200}\]$/.test(value);

/** What the app sent, or null when it isn't something to keep. */
export function readPushDevice(
  body: Record<string, unknown>,
): PushDevice | null {
  const { token, kinds, quiet, timeZone } = body;
  if (!isPushToken(token) || !Array.isArray(kinds) || !isTimeZone(timeZone)) {
    return null;
  }
  const { from, to } = (quiet ?? {}) as Partial<QuietTime>;
  if (quiet !== null && !(isHour(from) && isHour(to))) return null;
  return {
    token,
    kinds: NOTIFICATION_KINDS.filter((kind) => kinds.includes(kind)),
    // The same hour twice would be a whole day, which nobody means.
    quiet: isHour(from) && isHour(to) && from !== to ? { from, to } : null,
    timeZone,
  };
}

/** Whether it is quiet time where the device is. */
export function isQuiet(
  { quiet, timeZone }: Pick<PushDevice, "quiet" | "timeZone">,
  now: number,
): boolean {
  if (!quiet) return false;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const { from, to } = quiet;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** Something that happened in the family. */
export type FamilyEvent =
  | { type: "message"; repliesTo?: string; isPhoto?: boolean }
  | { type: "notice" }
  | { type: "call" };

export interface Notice {
  kind: NotificationKind;
  title: string;
  body: string;
  channel: Exclude<keyof typeof CHANNELS, "quiet">;
  opens: NotificationTarget;
}

/**
 * What to tell this person, who has these kinds on. Null when it is nothing
 * they asked for. An answer to them is still a message, for someone who has
 * switched answers off and messages on.
 */
export function noticeFor(
  event: FamilyEvent,
  name: string,
  personId: string,
  kinds: NotificationKind[],
): Notice | null {
  const all: Notice[] = [];
  if (event.type === "call") {
    all.push({
      kind: "calls",
      title: "Family call",
      body: `${name} started a call`,
      channel: "calls",
      opens: "call",
    });
  } else if (event.type === "notice") {
    all.push({
      kind: "notices",
      title: "Family board",
      body: `${name} put up a notice`,
      channel: "notices",
      opens: "board",
    });
  } else {
    const chat = {
      title: "Family chat",
      channel: "messages",
      opens: "chat",
    } as const;
    if (event.repliesTo === personId) {
      all.push({ ...chat, kind: "replies", body: `${name} answered you` });
    }
    all.push({
      ...chat,
      kind: "messages",
      body: event.isPhoto
        ? `${name} sent a photo`
        : `${name} wrote in the chat`,
    });
  }
  return all.find(({ kind }) => kinds.includes(kind)) ?? null;
}
