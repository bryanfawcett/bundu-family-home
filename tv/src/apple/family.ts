import type { FamilyRoomView } from "../../../lib/family/messages";
import { timeText, type ClockFormat } from "./clock.ts";

/** What the family home sends (lib/family/messages.ts), as far as a TV needs it. */
export interface FamilyMessage {
  id: string;
  kind: "chat" | "notice";
  text: string;
  /** RFC 3339, in UTC. */
  dateCreated: string;
  author: { id: string; name: string };
}

export interface FamilyRoom extends Pick<FamilyRoomView, "seal" | "sealedFor"> {
  /** Waiting: a parent has to open Family first. */
  me: { joined: boolean; isWaiting: boolean };
  chat: FamilyMessage[];
  notices: FamilyMessage[];
  /** Everyone who has joined. */
  circle: { id: string; name: string }[];
}

/** More than fit. */
export const MESSAGES_SHOWN = 12;
/** More faces than this would touch each other. */
const SEATS = 10;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The chat and the board together, newest first. */
export function latestMessages({ chat, notices }: FamilyRoom): FamilyMessage[] {
  return [...chat, ...notices]
    .sort((a, b) => b.dateCreated.localeCompare(a.dateCreated))
    .slice(0, MESSAGES_SHOWN);
}

/** Such as "on the board, Thu 3:05 PM". */
export function messageNote(
  { kind, dateCreated }: FamilyMessage,
  format: ClockFormat,
): string {
  const sent = new Date(dateCreated);
  const half = sent.getHours() < 12 ? " AM" : " PM";
  const time = `${DAYS[sent.getDay()]} ${timeText(sent, format)}${format === "12h" ? half : ""}`;
  return kind === "notice" ? `on the board, ${time}` : time;
}

/** What to do when there is nothing to read. */
export function invitation({ joined, isWaiting }: FamilyRoom["me"]): string {
  if (isWaiting) {
    return "Ask a parent to open Family on their phone first. Then the messages show here.";
  }
  return joined
    ? "No one has said anything yet. Open home.bundu.family/family on a phone or tablet to start."
    : "Open home.bundu.family/family on a phone or tablet to join your family here.";
}

/** Each person's initial, and their place around the fire from 0 to 1. */
export function seats(circle: FamilyRoom["circle"]) {
  return circle.slice(0, SEATS).map(({ id, name }, seat, seated) => {
    const angle = (2 * Math.PI * seat) / seated.length - Math.PI / 2;
    return {
      id,
      initial: [...name][0]?.toUpperCase() ?? "",
      x: 0.5 + 0.42 * Math.cos(angle),
      y: 0.5 + 0.37 * Math.sin(angle),
    };
  });
}
