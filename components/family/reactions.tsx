import { reactionsByKey } from "@/lib/family/reactions";
import type { FamilyMessage, FamilyRoomView } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

const names = new Intl.ListFormat("en", { type: "conjunction" });

/** What people answered a message with, and how many of them. */
export function Reactions({
  message,
  circle,
  className,
}: {
  message: FamilyMessage;
  circle: FamilyRoomView["circle"];
  className?: string;
}) {
  const given = reactionsByKey(message, circle);
  if (given.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)}>
      {given.map(({ key, label, names: from }) => (
        <li key={key} title={names.format(from)}>
          <span aria-hidden="true">
            {key}
            {from.length > 1 && ` ${from.length}`}
          </span>
          <span className="sr-only">
            {label} from {names.format(from)}
          </span>
        </li>
      ))}
    </ul>
  );
}
