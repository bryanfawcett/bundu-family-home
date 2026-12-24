/**
 * What the family writes to each other. Field names follow schema.org's
 * Message: text, author and dateCreated.
 */
export type MessageKind = "chat" | "notice";

export interface FamilyMessage {
  id: number;
  kind: MessageKind;
  text: string;
  /** RFC 3339, in UTC. */
  dateCreated: string;
  author: { id: string; name: string };
}

/** Everything one screen shows, as the person looking at it may see it. */
export interface FamilyRoomView {
  me: {
    id: string;
    name: string | null;
    isGuardian: boolean;
    canWrite: boolean;
  };
  /** Oldest first. */
  chat: FamilyMessage[];
  hasEarlierChat: boolean;
  /** Newest first. */
  notices: FamilyMessage[];
  /** Everyone who has given a name. Only a guardian is told. */
  members: FamilyMember[];
}

export interface FamilyMember {
  id: string;
  name: string;
  canWrite: boolean;
}

/** The person asking, always taken from their verified sign-in. */
export interface Member {
  id: string;
  isGuardian: boolean;
}

export const MAX_TEXT_LENGTH = 2000;
export const MAX_NAME_LENGTH = 30;
export const CHAT_PAGE = 50;
export const MAX_CHAT = 1000;

export const MESSAGES_PATH = "/family";
/** Opened as a WebSocket. It only says that something changed. */
export const LIVE_PATH = "/api/family/live";

/** The trimmed text, or null when it is empty, too long or not text. */
export function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= maxLength ? text : null;
}
