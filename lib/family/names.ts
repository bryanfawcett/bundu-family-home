/** As long as a full name may be in every Mukoko app. */
export const MAX_NAME_LENGTH = 120;

/**
 * The name to show, or null when it isn't one: an account can start with no
 * name, with a stand-in, or with its email address.
 */
export function realName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const words = name.trim().replace(/\s+/g, " ");
  return !words || words.includes("@") || words === "Family member"
    ? null
    : words;
}
