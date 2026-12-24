import { REACTIONS, type FamilyMessage, type FamilyRoomView } from "./messages";

/** Each reaction to a message once, with the names of who gave it. */
export function reactionsByKey(
  { reactions = [] }: FamilyMessage,
  circle: FamilyRoomView["circle"],
): { key: string; label: string; names: string[] }[] {
  const names = new Map(circle.map(({ id, name }) => [id, name]));
  return Object.entries(REACTIONS).flatMap(([key, label]) => {
    const from = reactions
      .filter((reaction) => reaction.key === key)
      .map(({ by }) => names.get(by) ?? "Someone");
    return from.length > 0 ? [{ key, label, names: from }] : [];
  });
}

/** Who has read as far as the newest message, apart from who wrote it. */
export function seenBy({ chat, circle, seen = [] }: FamilyRoomView): string[] {
  const newest = chat.at(-1);
  return circle
    .filter(
      ({ id }) =>
        id !== newest?.author.id &&
        seen.some(({ by, messageId }) => by === id && messageId === newest?.id),
    )
    .map(({ name }) => name);
}
