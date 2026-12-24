import type { SealStatus } from "./sealed/chat";

/**
 * What the family writes to each other. Field names follow schema.org's
 * Message: text, author and dateCreated.
 */
export type MessageKind = "chat" | "notice";

export interface FamilyMessage {
  id: string;
  kind: MessageKind;
  text: string;
  /** RFC 3339, in UTC. */
  dateCreated: string;
  author: { id: string; name: string };
  /**
   * In a sealed chat only. "locked": this device can't open it, and the text
   * says so. "plain": it came unsealed, so the server could read it.
   */
  seal?: "locked" | "plain";
}

/** Everything one screen shows, as the person looking at it may see it. */
export interface FamilyRoomView {
  /** Added by the device itself, in a sealed chat. */
  seal?: SealStatus;
  /**
   * Set when the chat is sealed: the person whose device this is. The chat's
   * text is then for the device to open (lib/family/sealed). Empty for someone
   * who has no place in the family yet.
   */
  sealedFor?: string | null;
  me: {
    id: string;
    /** False until they say what to call them. They can read before that. */
    joined: boolean;
    /** They have said what to call them, but no parent has opened the family. */
    isWaiting: boolean;
    isGuardian: boolean;
    canWrite: boolean;
  };
  /** Oldest first. */
  chat: FamilyMessage[];
  hasEarlierChat: boolean;
  /** Newest first. */
  notices: FamilyMessage[];
  /** Everyone who has joined. */
  circle: { id: string; name: string }[];
  /** The same people, and who may write. Only a parent is told. */
  members: FamilyMember[];
}

export interface FamilyMember {
  id: string;
  name: string;
  canWrite: boolean;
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
