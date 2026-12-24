/**
 * Finds rude words before a message is sent, and covers them where one shows.
 * It runs on the device, because in a sealed chat the server can't read a
 * message. It needs nothing else, so every app can use this same file.
 *
 * It is a help, not a guarantee: parents and Report are there for the rest. The
 * proper names of body parts are left out on purpose. A child must be able to
 * tell a parent that something happened.
 */

const START = "(?:mother|bull|horse|dumb|jack|dip|ma|u)?";
const END = "(?:s|z|es|er|ers|ed|in|ing|y|face|head|heads|hole|holes)?";

/** English, Afrikaans, Shona and Ndebele. */
const WORDS = [
  ..."fuck fuk shit bitch cunt ass arse bastard wank twat slut whore".split(
    " ",
  ),
  ..."dickhead pussy piss porn kys".split(" "),
  // About who someone is.
  ..."nigger nigga kaffir hotnot faggot retard spastic".split(" "),
  ..."fok fokken poes kak".split(" "),
  ..."mboro beche mhata duzvi hure".split(" "),
  ..."msunu mnqundu isifebe".split(" "),
];

/** What people write in place of a letter. */
const STANDS_FOR: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

/** "fuuuck" and "f*ck" too, but "as" isn't "ass". */
const pattern = (word: string) =>
  word.replace(/(.)(\1?)/g, (_, letter: string, twice: string, at: number) => {
    const either = at === 0 ? letter : `[${letter}*]`;
    return `${either}${twice ? "{2,}" : "+"}`;
  });

const RUDE = new RegExp(`^${START}(?:${WORDS.map(pattern).join("|")})${END}$`);
const TOKEN = /[\p{L}\p{M}\p{N}@$*!]+/gu;

function isRude(token: string): boolean {
  // The marks at the end of a sentence are not letters.
  const word = token.replace(/!+$/, "");
  if (!/\p{L}/u.test(word)) return false;
  const plain = word
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[0-9@$!]/g, (sign) => STANDS_FOR[sign] ?? sign);
  return RUDE.test(plain);
}

/** The text with stars in place of each rude word. */
export const coverRudeWords = (text: string) =>
  text.replace(TOKEN, (token) =>
    isRude(token) ? "*".repeat(token.length) : token,
  );

export const hasRudeWord = (text: string) => coverRudeWords(text) !== text;

/** What someone reads instead of sending it. */
export const RUDE_WORD =
  "There is a rude word in this. Change it, then send it again. If someone said it to you, tell a parent or press Report on their message.";
