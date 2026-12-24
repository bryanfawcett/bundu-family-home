import { helpSections } from "./data/content";
import type { FamilyMessage, FamilyRoomView } from "./family/messages";
import { THEMES } from "./themes";

/**
 * Search on the device, for the website and the apps. Each knows by itself how
 * to open what is found.
 */

export type Target =
  | "chat"
  | "theme"
  | "display"
  | "weather"
  | "two-step"
  | "passkeys"
  | "install"
  | "privacy"
  | "support"
  | "themes"
  /** The address of a guide. */
  | `/help/${string}`;

export interface Found {
  id: string;
  title: string;
  note?: string;
  target: Target;
}

export interface FoundGroup {
  title: "People" | "Chat" | "Board" | "Settings" | "Themes" | "Guides";
  found: Found[];
}

/** A place in the app. `words` are others that people may look for. */
interface Place {
  title: string;
  note?: string;
  words?: string;
  target: Target;
}

const SETTINGS: Place[] = [
  {
    title: "Theme",
    note: "How the family home looks on this screen.",
    words: "look picture colour color scene background",
    target: "theme",
  },
  {
    title: "Display",
    note: "The clock, and what the screen shows.",
    words:
      "settings widgets time 12h 24h news campfire screen saver sleep on fullscreen",
    target: "display",
  },
  {
    title: "Weather",
    note: "The place this screen shows the weather for.",
    words: "settings location town city temperature celsius fahrenheit",
    target: "weather",
  },
  {
    title: "Two-step sign-in",
    note: "A code from your phone each time you sign in.",
    words: "settings security two-factor authenticator password",
    target: "two-step",
  },
  {
    title: "Passkeys",
    note: "Sign in with your face, finger or phone.",
    words: "settings security fingerprint password",
    target: "passkeys",
  },
  {
    title: "Install on another device",
    note: "Get the app on a phone, tablet or TV.",
    words: "download android iphone ipad google play apple tv",
    target: "install",
  },
  { title: "Privacy", words: "policy data", target: "privacy" },
  { title: "Write to us", words: "support help problem", target: "support" },
];

const LOOKS: Place[] = [
  ...THEMES.map(({ name }) => ({
    title: name,
    words: "theme",
    target: "theme" as const,
  })),
  {
    title: "Your family's themes",
    note: "Add one you made.",
    words: "upload",
    target: "themes",
  },
];

const GUIDES: Place[] = helpSections.map(({ name, description, href }) => ({
  title: name,
  note: description,
  words: "help guide how",
  target: href,
}));

/** Without capitals and accents, so "Chipo" finds "chipó". */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Looks only through what is given to it: the copy of the room this device
 * keeps, and the app's own pages. Every word typed has to be there somewhere.
 */
export function search(
  typed: string,
  room: FamilyRoomView | undefined,
  /** When a message was sent, as the rest of the app says it. */
  time: (message: FamilyMessage) => string,
): FoundGroup[] {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (...texts: (string | undefined)[]) => {
    const all = plain(texts.filter(Boolean).join(" "));
    return words.every((word) => all.includes(word));
  };
  const pages = (places: Place[]): Found[] =>
    places
      .filter(({ title, note, words: more }) => has(title, note, more))
      .map(({ title, note, target }) => ({ id: title, title, note, target }));
  const messages = (from: FamilyMessage[]): Found[] =>
    from
      .filter(
        (message) =>
          message.seal !== "locked" && has(message.text, message.author.name),
      )
      .map((message) => ({
        id: message.id,
        title: `${message.author.name}, ${time(message)}`,
        note: message.text,
        target: "chat",
      }));

  const groups: FoundGroup[] = [
    {
      title: "People",
      found: (room?.circle ?? [])
        .filter(({ name }) => has(name))
        .map(({ id, name }) => ({ id, title: name, target: "chat" })),
    },
    // Newest first, like the board already is.
    { title: "Chat", found: messages(room?.chat ?? []).reverse() },
    { title: "Board", found: messages(room?.notices ?? []) },
    { title: "Settings", found: pages(SETTINGS) },
    { title: "Themes", found: pages(LOOKS) },
    { title: "Guides", found: pages(GUIDES) },
  ];
  return groups.filter(({ found }) => found.length > 0);
}
