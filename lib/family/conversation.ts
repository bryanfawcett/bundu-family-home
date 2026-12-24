import type { FamilyMessage } from "./messages";

/** Someone who writes again within this time adds to the same group. */
const GROUP_MS = 5 * 60_000;

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type ConversationRow =
  | { type: "day"; id: string; label: string }
  | {
      type: "message";
      id: string;
      message: FamilyMessage;
      mine: boolean;
      /** The first and last of what one person said in one go. */
      first: boolean;
      last: boolean;
    };

/** "Today", "Yesterday", or the date, with its year once that has changed. */
export function dayLabel(date: Date, now: Date): string {
  if (date.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  );
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const year =
    date.getFullYear() === now.getFullYear() ? "" : ` ${date.getFullYear()}`;
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}${year}`;
}

/**
 * A chat as the website, phones and tablets show it: a divider where each day
 * starts, and what one person says in one go kept together. Takes and gives
 * the oldest first. The days are the device's own.
 */
export function conversationRows(
  messages: FamilyMessage[],
  myId: string,
  now: Date,
): ConversationRow[] {
  const together = (a?: FamilyMessage, b?: FamilyMessage) => {
    if (!a || !b || a.author.id !== b.author.id) return false;
    const [before, after] = [new Date(a.dateCreated), new Date(b.dateCreated)];
    return (
      before.toDateString() === after.toDateString() &&
      after.getTime() - before.getTime() < GROUP_MS
    );
  };
  return messages.flatMap((message, i): ConversationRow[] => {
    const before = messages[i - 1];
    const sent = new Date(message.dateCreated);
    const newDay =
      !before ||
      new Date(before.dateCreated).toDateString() !== sent.toDateString();
    const row: ConversationRow = {
      type: "message",
      id: message.id,
      message,
      mine: message.author.id === myId,
      first: !together(before, message),
      last: !together(message, messages[i + 1]),
    };
    return newDay
      ? [
          {
            type: "day",
            id: `day-${sent.toDateString()}`,
            label: dayLabel(sent, now),
          },
          row,
        ]
      : [row];
  });
}
