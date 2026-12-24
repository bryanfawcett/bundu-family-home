import { messageTime } from "@/components/family/message-item";
import { settingsPath } from "@/components/settings/sections";
import { helpSections } from "@/lib/data/content";
import { MESSAGES_PATH, type FamilyRoomView } from "@/lib/family/messages";
import { THEMES } from "@/lib/themes";

export const SEARCH_PATH = "/search";

export interface Found {
  id: string;
  title: string;
  note?: string;
  href: string;
}

export interface FoundGroup {
  title: string;
  found: Found[];
}

/** A place in the app. `words` are others that people may look for. */
interface Place {
  title: string;
  note?: string;
  words?: string;
  href: string;
}

const SETTINGS: Place[] = [
  {
    title: "Theme",
    note: "How the family home looks on this screen.",
    words: "look picture colour color scene background",
    href: settingsPath("theme"),
  },
  {
    title: "Display",
    note: "The clock, what the screen shows and the screen saver.",
    words: "settings widgets time 12h 24h news campfire sleep on fullscreen",
    href: settingsPath("display"),
  },
  {
    title: "Weather",
    note: "The place this screen shows the weather for.",
    words: "settings location town city temperature celsius fahrenheit",
    href: settingsPath("weather"),
  },
  {
    title: "Two-step sign-in",
    note: "A code from your phone each time you sign in.",
    words: "settings security two-factor authenticator password",
    href: "/profile#two-step",
  },
  {
    title: "Passkeys",
    note: "Sign in with your face, finger or phone.",
    words: "settings security fingerprint password",
    href: "/profile#passkeys",
  },
  {
    title: "Install on another device",
    note: "Get the app on a phone, tablet or TV.",
    words: "download android iphone ipad google play apple tv",
    href: "/install",
  },
  { title: "Privacy", words: "policy data", href: "/privacy" },
  { title: "Write to us", words: "support help problem", href: "/support" },
];

const LOOKS: Place[] = [
  ...THEMES.map(({ name }) => ({
    title: name,
    words: "theme",
    href: settingsPath("theme"),
  })),
  {
    title: "Your family's themes",
    note: "Add one you made.",
    words: "upload",
    href: "/themes",
  },
];

const GUIDES: Place[] = helpSections.map(({ name, description, href }) => ({
  title: name,
  note: description,
  words: "help guide how",
  href,
}));

/** Without capitals and accents, so "Chipo" finds "chipó". */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Looks only through what is given to it: the copy of the room this device
 * keeps, and the app's own pages. Every word typed has to be there somewhere.
 */
export function search(typed: string, room?: FamilyRoomView): FoundGroup[] {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (...texts: (string | undefined)[]) => {
    const all = plain(texts.filter(Boolean).join(" "));
    return words.every((word) => all.includes(word));
  };
  const pages = (places: Place[]): Found[] =>
    places
      .filter(({ title, note, words: more }) => has(title, note, more))
      .map(({ title, note, href }) => ({ id: title, title, note, href }));
  const messages = (from: FamilyRoomView["chat"]): Found[] =>
    from
      .filter(
        (message) =>
          message.seal !== "locked" && has(message.text, message.author.name),
      )
      .map((message) => ({
        id: message.id,
        title: `${message.author.name}, ${messageTime(message)}`,
        note: message.text,
        href: MESSAGES_PATH,
      }));

  return [
    {
      title: "People",
      found: (room?.circle ?? [])
        .filter(({ name }) => has(name))
        .map(({ id, name }) => ({ id, title: name, href: MESSAGES_PATH })),
    },
    // Newest first, like the board already is.
    { title: "Chat", found: messages(room?.chat ?? []).reverse() },
    { title: "Board", found: messages(room?.notices ?? []) },
    { title: "Settings", found: pages(SETTINGS) },
    { title: "Themes", found: pages(LOOKS) },
    { title: "Guides", found: pages(GUIDES) },
  ].filter(({ found }) => found.length > 0);
}
