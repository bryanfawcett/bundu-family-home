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
  /**
   * The message this one answers. Only its id: each screen draws the quote from
   * the message it has, so the server never has to read what anyone wrote.
   */
  replyTo?: string;
  /** Oldest first, and at most one from each person. */
  reactions?: Reaction[];
  /** The picture that came with it. GET /api/family/photos?id=... has it. */
  photo?: Photo;
}

export interface Photo {
  id: string;
  /** In pixels, so that its place is kept while it loads. */
  width: number;
  height: number;
}

export interface Reaction {
  /** The person's id. */
  by: string;
  /** An emoji from REACTIONS. The server passes it on without looking. */
  key: string;
}

/** The last chat message someone has had on their screen. */
export interface Seen {
  by: string;
  messageId: string;
  /** Campfire's authoritative ordering; absent in older cached views. */
  sequence?: number;
}

/** Merge a live receipt without letting an out-of-order event undo a newer one. */
export function mergeSeen(
  room: Pick<FamilyRoomView, "seen" | "chat">,
  incoming: Seen,
): Seen[] {
  const receipts = room.seen ?? [];
  const previous = receipts.find(({ by }) => by === incoming.by);
  if (previous) {
    if (previous.sequence !== undefined && incoming.sequence !== undefined) {
      if (incoming.sequence <= previous.sequence) return receipts;
    } else if (previous.messageId === incoming.messageId) {
      if (incoming.sequence === undefined) return receipts;
    } else {
      // Older saved views may lack the sequence. Use the visible chat order
      // only when it proves that the new receipt is actually later.
      const before = room.chat.findIndex(({ id }) => id === previous.messageId);
      const after = room.chat.findIndex(({ id }) => id === incoming.messageId);
      if (before < 0 || after <= before) return receipts;
    }
  }
  return [...receipts.filter(({ by }) => by !== incoming.by), incoming];
}

/** A message someone asked their parents to look at. */
export interface Report {
  kind: MessageKind;
  messageId: string;
  /** Who wrote it, which stays known when they remove it themselves. */
  author: string;
  /** The names of who reported it. */
  by: string[];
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
    /** Parents may. Anyone else once a parent allows it. */
    canSendPhotos?: boolean;
  };
  /** Oldest first. */
  chat: FamilyMessage[];
  hasEarlierChat: boolean;
  /** Newest first. */
  notices: FamilyMessage[];
  /** Everyone who has joined. */
  circle: Person[];
  /** The same people, and who may write. Only a parent is told. */
  members: FamilyMember[];
  /** How far everyone has read. */
  seen?: Seen[];
  /** The ids of the people whose messages this person doesn't want to see. */
  blocked?: string[];
  /** Who blocked whom. Only a parent is told, and not of themselves. */
  blocks?: { by: Person; person: Person }[];
  /** What a parent still has to look at. Only a parent is told. */
  reports?: Report[];
  /** Who else asked us to delete their account. Only a parent is told. */
  leaving?: (Person & { askedAt: string })[];
}

export interface Person {
  id: string;
  name: string;
}

export interface FamilyMember extends Person {
  canWrite: boolean;
  canSendPhotos?: boolean;
}

export const MAX_TEXT_LENGTH = 2000;
export const CHAT_PAGE = 50;
export const MAX_CHAT = 1000;

/** The reactions to pick from, and the only ones that a screen shows. */
export const REACTIONS: Record<string, string> = {
  "👍": "Thumbs up",
  "❤️": "Heart",
  "😂": "Laughing",
  "😮": "Surprised",
  "😢": "Sad",
  "🎉": "Party",
};
/**
 * What a photo without words says in place of them, for a screen that can't
 * show it.
 */
export const PHOTO_TEXT = "Photo";

/** The words with a message. A photo without any has none to show. */
export const wordsOf = ({ photo, text }: FamilyMessage) =>
  photo && text === PHOTO_TEXT ? "" : text;

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Room for a reaction that is encrypted one day. */
export const MAX_REACTION_LENGTH = 2048;

export const MESSAGES_PATH = "/family";
/**
 * Opened as a WebSocket. It says that something changed, never what. A screen
 * that asks for them, with `?with=typing`, also gets LiveNews.
 */
export const LIVE_PATH = "/api/family/live";
/** What a screen sends while someone writes, at most this often. */
export const TYPING = "typing";
export const TYPING_EVERY_MS = 3000;

/** Small things that are not worth loading the room again for. */
export type LiveNews = { typing: string } | { seen: Seen };

/** The trimmed text, or null when it is empty, too long or not text. */
export function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= maxLength ? text : null;
}

export const isKind = (value: unknown): value is MessageKind =>
  value === "chat" || value === "notice";

export const isMessageId = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value.length <= 100;

/** What a parent should open People for. Empty when there is nothing. */
export function forParents({ reports = [], leaving = [] }: FamilyRoomView) {
  return [
    reports.length === 1
      ? "A message was reported"
      : reports.length > 1 && `${reports.length} messages were reported`,
    leaving.length === 1
      ? `${leaving[0].name} asked to delete their account`
      : leaving.length > 1 &&
        `${leaving.length} people asked to delete their accounts`,
  ]
    .filter(Boolean)
    .join(". ");
}
